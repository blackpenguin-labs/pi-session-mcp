# Codex plugin

The local Codex plugin contributes one stdio MCP server. Codex launches the
installed `pi-session-mcp` executable and forwards the value of
`PI_SESSION_MCP_CONFIG` from its launch environment to the server.
Installation copies the plugin manifests into the local Codex cache. The server
runs under your local account.

## Prerequisites

Use the local account that runs Codex on your Linux or macOS workstation.
You need a Codex CLI with `codex plugin add` support (verified with 0.180.0 on
Linux) and Node.js 22.19.0 or newer.
[Install Pi Session MCP from npm](installation.md#from-npm) and
[configure it](installation.md#2-configure) first. Both `node` and
`pi-session-mcp` must be on the `PATH` of the process that launches Codex.
Use a user-owned npm prefix if needed and add its `bin` directory to that `PATH`.

The npm package ships the server executable, CLI tools and bundled skills.
Obtain the `codex/` marketplace separately from a source checkout. If you
already have a checkout containing `codex/.agents/plugins/marketplace.json`,
reuse it. Otherwise, use Git to clone the repository into a stable directory
owned by your local account.

```bash
git clone https://github.com/blackpenguin-labs/pi-session-mcp.git "$HOME/pi-session-mcp-marketplace"
```

Keep the checkout at that path while the marketplace is registered. Codex
reads the marketplace manifests from the checkout and runs the executable
from your separate installation.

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

Removing the setup target also removes its owned, unmodified copies of
`pi-session-orchestration` and `pi-session-profiles`.

For a manual registration, use `codex mcp remove pi-session-mcp` (or its
actual alias). Check `codex mcp list` again before adding the plugin. Setup
tracks direct registrations only.

If you want the controller skills with the plugin, follow the
[manual skill installation instructions](skills.md#install-the-controller-skills-by-hand)
after removing any existing direct registration.

Pass the absolute path to your checkout's `codex/` directory as the marketplace
root. Adjust the path below if you used a different checkout.

```bash
codex plugin marketplace add "$HOME/pi-session-mcp-marketplace/codex"
codex plugin list --marketplace pi-session-mcp --available --json
codex plugin add pi-session-mcp@pi-session-mcp
codex mcp list
```

The list should show `pi-session-mcp` with command `pi-session-mcp`. In a
fresh Codex session, `/mcp` shows MCP startup status and tools. Each time you
launch Codex, make sure `PATH` includes the installed executable and
`PI_SESSION_MCP_CONFIG` points to your configuration. If the server fails to
start, check both in the launching environment and rerun Doctor before
restarting Codex. Changing the configuration file
requires a server restart, as with a direct registration.

Codex records the marketplace and the enabled plugin in its user
`config.toml` under `CODEX_HOME` (normally `~/.codex`).

## Remove the plugin

```bash
codex plugin remove pi-session-mcp@pi-session-mcp
codex plugin marketplace remove pi-session-mcp
```

Restart Codex after removal. You can now delete the marketplace checkout if
it was dedicated to the plugin. To switch back, reuse the installed package
and configuration with the
[direct Codex registration](client-setup.md#register-with-codex) instructions
or [setup](installation.md#4-register-a-client).
