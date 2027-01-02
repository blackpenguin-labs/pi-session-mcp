# Claude Code plugin

Choose this plugin or a [direct Claude Code registration](installation.md#4-register-a-client)
for the same client. The plugin brings the server, the
`pi-session-orchestration` and `pi-session-profiles` controller skills and
the Claude Code wake hook ([ADR 0023](adr/0023-claude-code-plugin.md)).

The **0.23.3** Claude Code marketplace snapshot pins the published
**0.23.3** npm runtime. Claude Code installs that locked version even if
you have a newer global package. Publishing a new npm release and updating
the GitHub marketplace snapshot are separate steps. The marketplace pin
moves after the new package is published.

## Configure and install

Run these steps on the machine and under the account that launches Claude
Code. You need Claude Code, Git, and Node.js 22.19.0 or newer and npm on
Claude Code's `PATH`. The plugin install needs access to GitHub and npm.
Start with your existing configuration or [create a configuration file](installation.md#2-configure).
That procedure works on a fresh machine without a global Pi Session MCP CLI.
Keep its absolute path exported as `PI_SESSION_MCP_CONFIG`. The install block
requires a readable, non-empty configuration file before adding the marketplace.

Close running Claude Code sessions before switching. In each project where
you configured Pi Session MCP, check `claude mcp list` for a direct entry.
Remove setup-owned entries with the [original setup release, configuration
and target](installation.md#remove). Remove manual entries with
`claude mcp remove pi-session-mcp -s <scope>`, using the actual alias and
original scope. Run project and local removals from the projects where you
added them. Setup removes its owned, unmodified controller skills and wake
hook. Check both skill names and any manual wake hook you added. Keep custom
files and retire duplicate manual integrations you no longer use.

Check `claude plugin marketplace list` and `claude plugin list`. On a fresh
install, add the GitHub marketplace and install the plugin in user scope.

```bash
if [[ ${PI_SESSION_MCP_CONFIG:-} = /* && -f "$PI_SESSION_MCP_CONFIG" &&
      -r "$PI_SESSION_MCP_CONFIG" && -s "$PI_SESSION_MCP_CONFIG" ]]; then
  claude plugin marketplace add --scope user blackpenguin-labs/pi-session-mcp &&
    claude plugin install pi-session-mcp@pi-session-mcp --scope user \
      --config "config_path=$PI_SESSION_MCP_CONFIG"
else
  printf '%s\n' 'Export PI_SESSION_MCP_CONFIG with the absolute path to a readable, non-empty configuration file.' >&2
  false
fi
```

If the marketplace is already registered, skip the `marketplace add` line
inside the block. If the plugin is already installed, reuse it and use
`/plugin` inside Claude Code to configure it. `config_path` is
the absolute path to the JSON file. Claude Code saves it and the manifest
passes it to the child as `PI_SESSION_MCP_CONFIG`. Later Claude Code launches
use that saved setting. Reopen Claude Code after editing the file or changing
the setting.

Claude Code caches the GitHub plugin and installs its locked dependencies
without lifecycle scripts. Use the GitHub marketplace command above. Adding
a local checkout as a filesystem marketplace reads the plugin in place and
skips dependency installation.

## Verify from a trusted project

1. Run `claude plugin list` and confirm `pi-session-mcp@pi-session-mcp` is
   enabled in user scope.
2. Run `claude mcp list` from the project you intend to use. If it says
   ``Not checked (folder not trusted; run `claude` here)``, open Claude Code
   in that project and approve trust only if you trust the directory. Then
   repeat the check. Expect `Connected` for
   `plugin:pi-session-mcp:pi-session-mcp`.
3. In a fresh Claude Code session in that project, open `/mcp` and check for
   the eight Pi Session MCP tools. Plugin tool names use
   `mcp__plugin_pi-session-mcp_pi-session-mcp__<tool>`; update any custom
   permissions or hooks you want to carry over from the direct tool prefix.

These checks cover plugin activation and MCP startup without a Pi provider.
A capability call through the client model uses that model. A
[live Pi session](installation.md#5-run-a-first-session) also needs its worker
provider and authentication.

## Optional CLI and wake hook

For offline Doctor, provider account sign-in or key management, or writer
operations used by `pi-session-profiles`, you can install the CLI at the
runtime version shown by `claude plugin list` and export the same configuration
path. For the 0.23.3 marketplace snapshot, that package is
`pi-session-mcp@0.23.3`. First check any existing global install and use the
[upgrade procedure](installation.md#upgrade) if it already serves a direct
registration. Use targeted setup registration commands only for clients on
the direct route.

The plugin ships its own copies of the controller skills. Your local skill
library overrides apply to direct setup, while the plugin loads its bundled
copies. The optional [wake feature](installation.md#wake-the-controller-claude-code)
uses `events.delivery: "spool"` in the configuration. The bundled hook adapts
plugin tool names to the packaged wake program. For this route the hook comes
from the plugin.

## Update

Close running Claude Code sessions, then refresh the marketplace and update
the installed plugin in its original scope.

```bash
claude plugin marketplace update pi-session-mcp
claude plugin update pi-session-mcp@pi-session-mcp --scope user
```

Reopen Claude Code in a trusted project and repeat verification. Use your
existing configuration and confirm `config_path` if Claude Code asks for it.

## Remove

Close Claude Code and uninstall in the original scope. Remove the marketplace
declaration if you added it for this plugin and no longer use it.

```bash
claude plugin uninstall pi-session-mcp@pi-session-mcp --scope user
claude plugin marketplace remove pi-session-mcp --scope user
```

Confirm with `claude plugin list` and `claude mcp list` from the project. To
switch back, keep your JSON file and follow
[direct registration](installation.md#4-register-a-client) with an installed
package and the scope you want. Keep that package if another client uses it.

The [release acceptance record](acceptance.md#v0233-pre-release-acceptance)
covers the provider-free release checks. Plugin verification here covers MCP
startup. Live Pi turns, wake delivery through the plugin, desktop clients and
container writer use need their own checks.
