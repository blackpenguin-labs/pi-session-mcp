/**
 * Evidence for the `isAlive` helper of the process-level tests (#322).
 *
 * The sequences that made it report a dead process as alive again are replayed
 * with a fake probe, so no timing is involved; one case uses a real process.
 */
import { spawn } from "node:child_process";
import { describe, expect, it } from "vitest";
import { isAlive, waitUntilDead, type LivenessProbe } from "./process-liveness.js";

const PID = 4242;
const RUNNING = `${PID} (node) S 1 ${PID} ${PID} 0 -1 4194560`;
const ZOMBIE = `${PID} (node) Z 1 ${PID} ${PID} 0 -1 4228096`;
const DEAD = `${PID} (node) X 1 ${PID} ${PID} 0 -1 4228096`;
const OK = "ok";

function failure(code: string): NodeJS.ErrnoException {
  return Object.assign(new Error(code), { code });
}

/**
 * A probe that answers from two scripts, one entry per call: `signals` holds
 * `OK` or an error code for each signal check, `stats` a stat line or
 * `{ error }` for each stat read. The last entry of a script repeats.
 */
function scripted(signals: readonly string[], stats: readonly (string | { error: string })[] = [RUNNING]):
  LivenessProbe & { signalCalls: () => number } {
  let signalCalls = 0;
  let statCalls = 0;
  const next = <T>(script: readonly T[], index: number): T => script[Math.min(index, script.length - 1)] as T;
  return {
    signal: () => {
      const outcome = next(signals, signalCalls);
      signalCalls += 1;
      if (outcome !== OK) throw failure(outcome);
    },
    readStat: async () => {
      const stat = next(stats, statCalls);
      statCalls += 1;
      if (typeof stat !== "string") throw failure(stat.error);
      return stat;
    },
    signalCalls: () => signalCalls,
  };
}

describe("isAlive", () => {
  it("reports a running process as alive", async () => {
    expect(await isAlive(PID, scripted([OK]))).toBe(true);
  });

  it.each([["zombie", ZOMBIE], ["dead", DEAD]])("reports a %s process as not alive", async (_name, stat) => {
    expect(await isAlive(PID, scripted([OK], [stat]))).toBe(false);
  });

  it("reads the state after the last parenthesis of a command name that contains one", async () => {
    expect(await isAlive(PID, scripted([OK], [`${PID} (a) Z b) S 1 1 1 0`]))).toBe(true);
    expect(await isAlive(PID, scripted([OK], [`${PID} (a) S b) Z 1 1 1 0`]))).toBe(false);
  });

  it("reports a process gone from the signal check as not alive", async () => {
    expect(await isAlive(PID, scripted(["ESRCH"]))).toBe(false);
  });

  it("reports a process that another user owns as alive", async () => {
    expect(await isAlive(PID, scripted(["EPERM"]))).toBe(true);
  });

  // The recorded flake: the first call sees the zombie; the process is reaped
  // between the signal check and the stat read of the second call.
  it("does not report a process alive again after it was seen as a zombie and then reaped", async () => {
    const probe = scripted([OK, OK, "ESRCH"], [ZOMBIE, { error: "ENOENT" }]);
    expect(await isAlive(PID, probe)).toBe(false);
    expect(await isAlive(PID, probe)).toBe(false);
  });

  it.each(["ENOENT", "ESRCH", "EACCES"])("asks the signal again when the stat read fails with %s", async (code) => {
    const reaped = scripted([OK, "ESRCH"], [{ error: code }]);
    expect(await isAlive(PID, reaped)).toBe(false);
    expect(reaped.signalCalls()).toBe(2);
    const reachable = scripted([OK, OK], [{ error: code }]);
    expect(await isAlive(PID, reachable)).toBe(true);
    expect(reachable.signalCalls()).toBe(2);
  });

  // No /proc (macOS), or a /proc of another PID namespace: the stat entry is
  // missing for a live process, and only the signal check can tell.
  it("keeps a reachable process alive when its stat entry is missing", async () => {
    expect(await isAlive(PID, scripted([OK], [{ error: "ENOENT" }]))).toBe(true);
    expect(await isAlive(PID, scripted([OK, "EPERM"], [{ error: "ENOENT" }]))).toBe(true);
  });

  it("reports a live real process as alive and a killed, reaped one as not alive", async () => {
    const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
    const pid = child.pid;
    expect(pid).toBeGreaterThan(0);
    try {
      expect(await isAlive(pid ?? 0)).toBe(true);
    } finally {
      const exited = new Promise((done) => child.once("exit", done));
      child.kill("SIGKILL");
      await exited;
    }
    expect(await isAlive(pid ?? 0)).toBe(false);
  });
});

describe("waitUntilDead", () => {
  it("treats the first observation of death as final", async () => {
    // The first call sees a zombie; a second call would see the process alive again.
    const probe = scripted([OK], [ZOMBIE, RUNNING]);
    expect(await waitUntilDead(PID, { attempts: 5, intervalMs: 0, probe })).toBe(true);
    expect(probe.signalCalls()).toBe(1);
  });

  it("returns true once a process alive at first has gone", async () => {
    const probe = scripted([OK, OK, "ESRCH"]);
    expect(await waitUntilDead(PID, { attempts: 5, intervalMs: 0, probe })).toBe(true);
    expect(probe.signalCalls()).toBe(3);
  });

  it("returns false for a process that stays alive through every attempt", async () => {
    const probe = scripted([OK]);
    expect(await waitUntilDead(PID, { attempts: 3, intervalMs: 0, probe })).toBe(false);
    expect(probe.signalCalls()).toBe(4);
  });
});
