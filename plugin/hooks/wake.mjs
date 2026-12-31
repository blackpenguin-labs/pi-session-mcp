/**
 * The plugin's wake hook (ADR 0023). Claude Code names the plugin's tools
 * `mcp__plugin_pi-session-mcp_pi-session-mcp__<tool>`; the packaged `pi-session-mcp-wake` program arms
 * only on the registered server name. This adapter renames the tool in the hook input and runs that
 * program in this process, so its parent check, signals and exit codes are unchanged.
 */
import { realpathSync } from "node:fs";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";

const PLUGIN_PREFIX = "mcp__plugin_pi-session-mcp_pi-session-mcp__";
const REGISTERED_PREFIX = "mcp__pi-session-mcp__";
const INPUT_MAX_BYTES = 1024 * 1024;

/** Anything that is not a plugin tool call of this server yields an empty input, which arms nothing. */
export function toRegisteredName(text) {
  try {
    const input = JSON.parse(text);
    if (typeof input?.tool_name !== "string" || !input.tool_name.startsWith(PLUGIN_PREFIX)) return "";
    return JSON.stringify({ ...input, tool_name: REGISTERED_PREFIX + input.tool_name.slice(PLUGIN_PREFIX.length) });
  } catch {
    return "";
  }
}

async function* rewritten(source) {
  const chunks = [];
  let size = 0;
  for await (const chunk of source) {
    size += chunk.length;
    if (size > INPUT_MAX_BYTES) return;
    chunks.push(chunk);
  }
  yield Buffer.from(toRegisteredName(Buffer.concat(chunks).toString("utf8")), "utf8");
}

function isEntryPoint() {
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false; // imported, or the script's path is gone: nothing to do, and no stack trace
  }
}

if (isEntryPoint()) {
  try {
    const stdin = Readable.from(rewritten(process.stdin), { objectMode: false });
    Object.defineProperty(process, "stdin", { configurable: true, get: () => stdin });
    const { main } = await import("../node_modules/pi-session-mcp/dist/wake-main.js");
    await main();
  } catch {
    process.exit(0); // a hook never fails the client
  }
}
