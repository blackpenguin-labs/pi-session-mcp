# Codex plugin

The local Codex plugin registers one stdio MCP server. Codex launches the
installed `pi-session-mcp` executable and forwards `PI_SESSION_MCP_CONFIG`
from its own environment. Installation copies the plugin manifests into the
local Codex cache. The server runs under your local account.

## Prerequisites

Use the local account that runs Codex on your Linux or macOS workstation.
You need a checkout containing the `codex/` marketplace, a Codex CLI with
`codex plugin add` support (verified with 0.180.0 on Linux), and Node.js 22.19.0 or
newer. [Install Pi Session MCP](installation.md#1-install) and
[configure it](installation.md#2-configure) first. Both `node` and
`pi-session-mcp` must be on the `PATH` of the process that launches Codex.
Use a user-owned npm prefix if needed and add its `bin` directory to that
`PATH`.

## Add the plugin

In the terminal you use to launch Codex, point to your existing configuration
with an absolute path and check it with offline Doctor. List the current MCP
registrations before switching:

```bash
export PI_SESSION_MCP_CONFIG="/absolute/path/to/pi-session-mcp.json"
command -v pi-session-mcp
pi-session-mcp-doctor
codex mcp list
```

Use one registration per Codex installation. If setup created the existing
registration, run the following with the same configuration it registered:

```bash
pi-session-mcp-setup --remove --target codex:user:pi-session-mcp
```

For a manual registration, use `codex mcp remove pi-session-mcp` (or its
actual alias). Check `codex mcp list` again before adding the plugin. Setup
tracks direct registrations only. Use its client registration operations
only when using the direct registration method.

Pass the local checkout's `codex/` directory as the marketplace root:

```bash
codex plugin marketplace add "/absolute/path/to/pi-session-mcp/codex"
codex plugin list --marketplace pi-session-mcp --available --json
codex plugin add pi-session-mcp@pi-session-mcp
codex mcp list
```

The list should show `pi-session-mcp` with command `pi-session-mcp`. In a
fresh Codex session, `/mcp` shows MCP startup status and tools. Start Codex
from an environment with the same `PATH` and `PI_SESSION_MCP_CONFIG` each
time. If the server fails to start, check both in the launching environment
and rerun Doctor before restarting Codex. Changing the configuration file
requires a server restart, as with a direct registration.

Codex records the marketplace and the enabled plugin in its user
`config.toml` under `CODEX_HOME` (normally `~/.codex`).

## Remove the plugin

```bash
codex plugin remove pi-session-mcp@pi-session-mcp
codex plugin marketplace remove pi-session-mcp
```

Restart Codex after removal. The installed package and the configuration file
are separate from the plugin. To switch back, follow the
[direct Codex registration](client-setup.md#register-with-codex) instructions
or use [setup](installation.md#4-register-a-client) with the same configuration.
