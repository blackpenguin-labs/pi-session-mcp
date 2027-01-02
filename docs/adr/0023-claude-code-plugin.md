# ADR 0023: a Claude Code plugin for distribution

**Status:** Proposed (2026-12-28). The maintainer asked for the plugin; merging
this record accepts it.

- Amends [ADR 0003](0003-post-mvp-maintenance.md), which plans no new feature
  phase, for distribution only.
- Extends [ADR 0011](0011-turn-events-and-controller-wake.md): the plugin runs
  the wake program behind a name adapter.
- Implements [#345](https://github.com/blackpenguin-labs/pi-session-mcp/issues/345).

## Context

Installing for Claude Code takes a global npm install and the setup CLI. A
Claude Code plugin can bring the server, the controller skills and the wake hook
in one step. `dist/` is not tracked, and npm does not ship a lockfile inside a
package.

## Decision

- `plugin/` holds a wrapper whose only code is the hook's name adapter. Its `package.json` depends on
  the published package at one exact version, with a committed lockfile.
  Claude Code installs that tree without lifecycle scripts.
- `.claude-plugin/marketplace.json` at the repository root lists it.
- The controller skills are copies, checked byte for byte by a test. Claude Code
  installs no dependencies for a plugin whose skills point into `node_modules`.
- The path of the configuration file is the plugin's one user setting, passed as
  `PI_SESSION_MCP_CONFIG`.
- The wake hook ships in the plugin as `plugin/hooks/wake.mjs`. It renames this
  plugin's tool names to the registered ones and runs the packaged wake program,
  so the published version needs no change.
- `setup` is unchanged. It remains the way to provision writers and to register
  Codex, and it does not detect the plugin.

## Rejected

- The repository root as the plugin: it has no built files.
- A marketplace entry with an `npm` source: the package would need plugin files
  and a shrinkwrap, which also changes installations without the plugin.
- Teaching the wake program the plugin's names: the plugin would poll, or a
  controller would wait without a wake, until a new package release.
- A self-contained Codex plugin: in a trial Codex installed no dependencies and
  showed the plugin path variable unexpanded.

## Consequences

- Each release needs a follow-up change that moves the plugin's pin, after the
  version is on npm ([Releasing](../releasing.md#update-the-claude-code-plugin)).
- The plugin's lockfile is a second dependency tree to audit.
- Plugin and registered server can both be configured; the operator removes one.
- The public MCP contract is unchanged.

## Codex follow-up

The [local Codex plugin](../codex-plugin.md) uses a separate marketplace rooted
at `codex/`. Codex resolves the already installed executable on its `PATH`.
The stdio `env_vars` setting forwards the existing configuration path by name
through the [Codex compatibility manifest](https://developers.openai.com/plugins/build/plugins).
The local marketplace is opt-in. The Codex plugin version describes the
manifest and can move independently of the package version.
