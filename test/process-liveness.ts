import { readFile } from "node:fs/promises";

/**
 * Liveness check for a process that is not a child of the test, for example a
 * descendant that was killed and orphaned.
 *
 * A killed orphan is a zombie until its new parent reaps it. During that window
 * `kill(pid, 0)` still succeeds and `/proc/<pid>/stat` reads state `Z`; once it
 * is reaped, `kill` fails with `ESRCH` and the stat read with `ENOENT`. The two
 * checks are separate system calls, so the process can be reaped between them
 * (#322). A failed stat read therefore does not decide by itself: the signal
 * check is asked again, and it fails once the process is reaped. Where the
 * stat entry cannot be read for another reason (no `/proc` on macOS, or a
 * `/proc` of another PID namespace), that second signal check decides alone.
 */
export interface LivenessProbe {
  /** Throws when no such process exists, like `process.kill(pid, 0)`. */
  signal(pid: number): void;
  /** Reads `/proc/<pid>/stat`; rejects when the file cannot be read. */
  readStat(pid: number): Promise<string>;
}

export const systemProbe: LivenessProbe = {
  signal: (pid) => { process.kill(pid, 0); },
  readStat: (pid) => readFile(`/proc/${pid}/stat`, "utf8"),
};

function errorCode(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "code" in error ? String((error as { code: unknown }).code) : undefined;
}

function signalReaches(pid: number, probe: LivenessProbe): boolean {
  try {
    probe.signal(pid);
    return true;
  } catch (error) {
    // EPERM means the process exists and belongs to someone else.
    return errorCode(error) === "EPERM";
  }
}

export async function isAlive(pid: number, probe: LivenessProbe = systemProbe): Promise<boolean> {
  if (!signalReaches(pid, probe)) return false;
  let stat: string;
  try {
    stat = await probe.readStat(pid);
  } catch {
    // Reaped since the first check, or no readable entry at all: ask the signal again.
    return signalReaches(pid, probe);
  }
  // The state follows the last ")" of the command name, which may itself contain ")".
  const state = stat.slice(stat.lastIndexOf(")") + 2, stat.lastIndexOf(")") + 3);
  return state !== "Z" && state !== "X";
}

export interface WaitOptions { attempts?: number; intervalMs?: number; probe?: LivenessProbe }

/**
 * Polls until the process is first seen dead and returns true at once: a process
 * seen dead is not asked again, so a later check cannot revoke the observation.
 * Returns false only when it was still alive after every attempt.
 */
export async function waitUntilDead(pid: number, options: WaitOptions = {}): Promise<boolean> {
  const { attempts = 30, intervalMs = 100, probe = systemProbe } = options;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (!await isAlive(pid, probe)) return true;
    await new Promise((done) => setTimeout(done, intervalMs));
  }
  return !await isAlive(pid, probe);
}
