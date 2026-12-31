/**
 * The Claude Code plugin in `plugin/` (ADR 0023) is data: it is checked here against the sources it
 * depends on, without a client, a network or an installed dependency.
 */
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { WAKE_BUDGET_MS, WAKE_TIMEOUT_MARGIN_SECONDS } from "../src/setup-hooks.js";
import { parseHookInput } from "../src/wake-hook.js";

const root = new URL("../", import.meta.url);
const text = (path: string): Promise<string> => readFile(new URL(path, root), "utf8");
const json = async <T>(path: string): Promise<T> => JSON.parse(await text(path)) as T;
const PLUGIN_SKILLS = ["pi-session-orchestration", "pi-session-profiles"];
const TOOL_PREFIX = "mcp__plugin_pi-session-mcp_pi-session-mcp__";

async function files(directory: string): Promise<string[]> {
  const base = fileURLToPath(new URL(`${directory}/`, root));
  const entries = await readdir(base, { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).map((entry) => `${entry.parentPath}/${entry.name}`.slice(base.length).replace(/^\//, "")).sort();
}

describe("Claude Code plugin", () => {
  it("is listed by the marketplace file at the repository root", async () => {
    const marketplace = await json<{ name: string; plugins: Array<{ name: string; source: string }> }>(".claude-plugin/marketplace.json");
    expect(marketplace.name).toBe("pi-session-mcp");
    expect(marketplace.plugins.map(({ name, source }) => ({ name, source }))).toEqual([{ name: "pi-session-mcp", source: "./plugin" }]);
  });

  it("pins one package version in its manifest, dependency and lockfile", async () => {
    const manifest = await json<{ name: string; version: string }>("plugin/.claude-plugin/plugin.json");
    const dependencies = await json<{ version: string; dependencies: Record<string, string> }>("plugin/package.json");
    const lock = await json<{ packages: Record<string, { version?: string; dependencies?: Record<string, string>; integrity?: string; resolved?: string }> }>("plugin/package-lock.json");
    expect(manifest.name).toBe("pi-session-mcp");
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(dependencies.version).toBe(manifest.version);
    expect(dependencies.dependencies).toEqual({ "pi-session-mcp": manifest.version });
    expect(lock.packages[""]?.dependencies).toEqual(dependencies.dependencies);
    expect(lock.packages["node_modules/pi-session-mcp"]?.version).toBe(manifest.version);
    // Claude Code installs the lockfile as it is: every entry names exact bytes from the registry.
    for (const [path, entry] of Object.entries(lock.packages)) {
      if (path === "") continue;
      expect(entry.integrity, path).toMatch(/^sha512-/);
      expect(entry.resolved, path).toMatch(/^https:\/\/registry\.npmjs\.org\//);
      expect(entry.version, path).toMatch(/^\d+\.\d+\.\d+/);
      expect(entry.resolved!.endsWith(`-${entry.version!.split("+")[0]}.tgz`), path).toBe(true);
    }
  });

  it("starts the server of the installed package with the configured file", async () => {
    const mcp = await json<{ mcpServers: Record<string, unknown> }>("plugin/.mcp.json");
    expect(mcp.mcpServers).toEqual({
      "pi-session-mcp": {
        command: "node",
        args: ["${CLAUDE_PLUGIN_ROOT}/node_modules/pi-session-mcp/dist/main.js"],
        env: { PI_SESSION_MCP_CONFIG: "${user_config.config_path}" },
      },
    });
    const manifest = await json<{ userConfig: { config_path: { type: string; required: boolean } } }>("plugin/.claude-plugin/plugin.json");
    expect(manifest.userConfig.config_path).toMatchObject({ type: "file", required: true });
  });

  it("arms the wake program for exactly the plugin's prompt and poll tools, with the setup budget", async () => {
    const { hooks } = await json<{ hooks: { PostToolUse: Array<{ matcher: string; hooks: Array<{ command: string; timeout: number; asyncRewake: boolean }> }> } }>("plugin/hooks/hooks.json");
    expect(hooks.PostToolUse).toHaveLength(1);
    const [entry] = hooks.PostToolUse;
    expect(entry!.matcher.split("|")).toEqual([`${TOOL_PREFIX}pi_session_prompt`, `${TOOL_PREFIX}pi_turn_get`]);
    const running = { ok: true, turn: { turnId: "22222222-2222-4222-8222-222222222222", sessionId: "11111111-1111-4111-8111-111111111111", state: "running" } };
    // The packaged program knows only the registered server name; the plugin's adapter renames the tool.
    const { toRegisteredName } = await import(new URL("plugin/hooks/wake.mjs", root).href) as { toRegisteredName: (text: string) => string };
    for (const tool of entry!.matcher.split("|")) expect(parseHookInput(toRegisteredName(JSON.stringify({ tool_name: tool, tool_response: running }))), tool).toBeDefined();
    for (const other of ["mcp__pi-session-mcp__pi_turn_get", "mcp__plugin_other_pi-session-mcp__pi_turn_get", "Bash"]) {
      expect(toRegisteredName(JSON.stringify({ tool_name: other, tool_response: running })), other).toBe("");
    }
    expect(entry!.hooks).toEqual([{
      type: "command",
      command: `node "\${CLAUDE_PLUGIN_ROOT}/hooks/wake.mjs" --budget-ms ${WAKE_BUDGET_MS}`,
      timeout: Math.ceil(WAKE_BUDGET_MS / 1000) + WAKE_TIMEOUT_MARGIN_SECONDS,
      asyncRewake: true,
    }]);
  });

  it("hands the renamed input to the installed wake program and keeps its exit code", async () => {
    const directory = await mkdtemp(join(tmpdir(), "claude-plugin-"));
    try {
      const dist = join(directory, "node_modules", "pi-session-mcp", "dist");
      await mkdir(dist, { recursive: true });
      await cp(fileURLToPath(new URL("plugin/hooks/", root)), join(directory, "hooks"), { recursive: true });
      await writeFile(join(directory, "node_modules", "pi-session-mcp", "package.json"), '{"type":"module"}');
      await writeFile(join(dist, "wake-main.js"), `export async function main() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  process.stderr.write(Buffer.concat(chunks));
  process.exit(2);
}
`);
      const result = spawnSync(process.execPath, [join(directory, "hooks", "wake.mjs"), "--budget-ms", "1000"], {
        input: JSON.stringify({ tool_name: `${TOOL_PREFIX}pi_turn_get`, tool_response: {} }), encoding: "utf8",
      });
      expect(result.status).toBe(2);
      expect(JSON.parse(result.stderr)).toEqual({ tool_name: "mcp__pi-session-mcp__pi_turn_get", tool_response: {} });
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  // Claude Code installs no dependencies for a plugin whose skills point into node_modules, so these are copies.
  it("carries the controller skills byte for byte", async () => {
    expect((await readdir(new URL("plugin/skills/", root))).sort()).toEqual(PLUGIN_SKILLS);
    for (const skill of PLUGIN_SKILLS) {
      const names = await files(`skills/${skill}`);
      expect(await files(`plugin/skills/${skill}`), skill).toEqual(names);
      for (const name of names) expect(await text(`plugin/skills/${skill}/${name}`), `${skill}/${name}`).toBe(await text(`skills/${skill}/${name}`));
    }
  });
});
