# Claude Code plugin

The repository is a Claude Code plugin marketplace with one plugin,
`pi-session-mcp` ([ADR 0023](adr/0023-claude-code-plugin.md)). The plugin brings

- the MCP server of the npm package `pi-session-mcp`, at the exact version that
  `plugin/package.json` names,
- the controller skills `pi-session-orchestration` and `pi-session-profiles`,
- the wake hook for [turn events](installation.md#wake-the-controller-claude-code).

It does not configure anything, sign in to a provider or provision writers.

## Install

You need Claude Code, `node` 22.19.0 or newer and `npm` on the `PATH` of Claude
Code, and a configuration file ([Configure](installation.md#2-configure)).

If `setup` registered Pi Session MCP for Claude Code before, remove that
registration first. Otherwise Claude Code starts two servers and lists the
skills twice. `setup` needs `PI_SESSION_MCP_CONFIG` to point at the
configuration it registered, else it stops with `config_required`:

```bash
PI_SESSION_MCP_CONFIG=/absolute/path/to/pi-session-mcp.json \
  pi-session-mcp-setup --remove --target claude-code:user:pi-session-mcp
claude mcp list
```

Repeat for each scope that you registered, and install the plugin only when
`claude mcp list` no longer shows `pi-session-mcp`. A registration that `setup`
did not create is removed with `claude mcp remove`.

Then add the marketplace from GitHub and install the plugin:

```bash
claude plugin marketplace add blackpenguin-labs/pi-session-mcp
claude plugin install pi-session-mcp@pi-session-mcp \
  --config config_path=/absolute/path/to/pi-session-mcp.json
```

Inside Claude Code, `/plugin` does the same and asks for the path of the
configuration file.

Claude Code copies the plugin into its cache and installs the locked
dependencies there, about 210 MB, without lifecycle scripts and within its own
time limit for that step. Do not add a local clone as the marketplace: Claude
Code then reads the plugin in place, where no dependencies are installed, and
the server does not start.

## Differences from a `setup` registration

- **Tool names** are `mcp__plugin_pi-session-mcp_pi-session-mcp__<tool>`.
  Permission rules and hooks of your own that name
  `mcp__pi-session-mcp__<tool>` do not match them.
- **No executables on the `PATH`.** For `pi-session-mcp-provider` (sign-in and
  keys), `pi-session-mcp-doctor` and the writer operations of
  `pi-session-mcp-setup`, which the `pi-session-profiles` skill uses, install the same version globally
  (`npm install -g pi-session-mcp@<version>`) and set `PI_SESSION_MCP_CONFIG`.
  Do not pass `--target` for Claude Code: that registers a second server. The
  `setup` commands cannot see the plugin and do not warn about it.
- **Skill overrides** from your [skill library](skills.md#customize-and-add-skills)
  are not applied to the plugin's controller skills. Where a skill refers to the
  installed package, that is the package in the plugin cache or your global
  installation of the same version.

## Wake hook

The plugin's hook is `plugin/hooks/wake.mjs`. It renames the plugin's tool in the
hook input to the registered name and runs `dist/wake-main.js` of the installed
package, which knows only that name. Set
`events.delivery` to `spool` in the configuration to use it; the limits in
[Installation](installation.md#wake-the-controller-claude-code) apply.

## Update and remove

```bash
claude plugin marketplace update pi-session-mcp
claude plugin update pi-session-mcp@pi-session-mcp
claude plugin uninstall pi-session-mcp@pi-session-mcp
```

The plugin version equals the package version, so an installation changes only
when the plugin moves to another release.

## Not established

The plugin was installed from a Git marketplace with Claude Code on Linux, and
the server installed by it listed its eight tools when started directly. No
model session has used the plugin: no tool call, turn or wake through it. It was
not tried on macOS, with the desktop application, or together with container
writers. See [Codex plugin](codex-plugin.md) for installing on Codex.
