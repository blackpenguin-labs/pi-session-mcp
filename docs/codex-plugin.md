# Codex plugin

Choose this plugin or a [direct Codex MCP registration](installation.md#4-register-a-client)
for the same Codex profile. The plugin adds one stdio MCP server. Codex
runs the separately installed `pi-session-mcp` npm executable and forwards
`PI_SESSION_MCP_CONFIG` from its launch environment.

## Prerequisites

Use the local account and Linux or macOS machine that run Codex. You need
Node.js 22.19.0 or newer, Git and a Codex CLI with `codex plugin add` support
(verified with 0.180.0 on Linux).

1. [Install the exact npm package version you want](installation.md#from-npm)
   and [configure it](installation.md#2-configure). Reuse an existing package
   and configuration if they already meet your needs. Put both `node` and the
   npm prefix's `bin` directory on the `PATH` used to launch Codex.
2. Obtain a persistent checkout containing
   `codex/.agents/plugins/marketplace.json`. Reuse one if you have it. For a
   fresh checkout, clone into a stable directory under your account.

   ```bash
   git clone https://github.com/blackpenguin-labs/pi-session-mcp.git "$HOME/pi-session-mcp-marketplace"
   ```

Keep the checkout at that path while its marketplace is registered. Codex
reads marketplace manifests there and caches the installed plugin. The
plugin's manifest version and the npm server version are independent.

## Add the plugin

Close running Codex sessions before switching. Use the same terminal in which
you configured `PI_SESSION_MCP_CONFIG`. In a new terminal, export the absolute
path to that same file before continuing. Resolve any Doctor errors and
review its warnings before proceeding.

```bash
if [[ ${PI_SESSION_MCP_CONFIG:-} = /* && -f "$PI_SESSION_MCP_CONFIG" &&
      -r "$PI_SESSION_MCP_CONFIG" && -s "$PI_SESSION_MCP_CONFIG" ]]; then
  command -v node pi-session-mcp &&
    codex mcp list &&
    codex plugin list &&
    pi-session-mcp-doctor
else
  printf '%s\n' 'Export PI_SESSION_MCP_CONFIG with the absolute path to a readable, non-empty configuration file.' >&2
  false
fi
```

If a direct registration exists, remove it first. For a setup-owned entry,
use the same configuration and release used to create it:

```bash
pi-session-mcp-setup --remove --target codex:user:pi-session-mcp
```

Setup removes its owned, unmodified copies of both controller skills too.
For a manual entry, run `codex mcp remove pi-session-mcp` (or use its actual
alias). Check the MCP listing again before installing the plugin.

For a fresh installation, register the absolute path to your checkout's
`codex/` directory, then add the plugin.

```bash
codex plugin marketplace add "$HOME/pi-session-mcp-marketplace/codex"
codex plugin list --marketplace pi-session-mcp --available --json
codex plugin add pi-session-mcp@pi-session-mcp
```

Reuse an existing marketplace and enabled plugin on rerun. Codex records
them in the user `config.toml` under `CODEX_HOME` (normally `~/.codex`).
Use that same Codex profile for installation, launch and removal.

## Verify in the launch environment

Run `codex mcp list`. Expect one enabled `pi-session-mcp` entry with command
`pi-session-mcp` and the forwarded configuration variable. This checks the
stored integration. Launch a fresh `codex` from that same environment and
use `/mcp` to check startup and discovery of the eight tools. For a direct
check of the server and its aliases, use
[MCP Inspector](client-setup.md#run-the-server-by-hand) with the same
executable and environment, then call `pi_capabilities_get` with `{}`.

Doctor, tool discovery and the capability call made directly over MCP need
no provider request. Asking the Codex model to call the tool uses the client
model. A [live Pi session](installation.md#5-run-a-first-session) additionally
needs the worker profile's provider authentication.

Each time you launch Codex, provide the same `PATH` and absolute
`PI_SESSION_MCP_CONFIG`. If startup fails, check those values in the launching
environment and rerun Doctor before restarting. Restart after changing the
configuration so the server reads it again.

## Optional controller skills

To use `pi-session-orchestration` and `pi-session-profiles`, follow the
[manual skill installation instructions](skills.md#install-the-controller-skills-by-hand)
for `~/.agents/skills/`. Both come from the installed npm package. Before
copying, check for existing directories and reuse suitable copies or keep
your custom versions. Restart Codex to pick up the skills. To undo this
optional step, remove only the copies you installed for this route and no
longer use.

## Remove the plugin

Close Codex, then remove the plugin and, if you no longer use it, its
marketplace.

```bash
codex plugin remove pi-session-mcp@pi-session-mcp
codex plugin marketplace remove pi-session-mcp
```

Check `codex plugin list` and `codex mcp list` in the same profile. You can
delete a dedicated marketplace checkout after unregistering it. To switch
back, reuse the package and configuration with
[manual direct registration](client-setup.md#register-with-codex) or
[setup-managed registration](installation.md#4-register-a-client).
