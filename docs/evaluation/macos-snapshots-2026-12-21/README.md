# Review snapshot acceptance on macOS

This record covers the manual run required by
[#221](https://github.com/blackpenguin-labs/pi-session-mcp/issues/221). It follows
[ADR 0015](../../adr/0015-review-snapshots.md) and
[Execution modes](../../execution-modes.md#review-snapshots), and it mirrors the
Linux record in [`../review-snapshots-2026-11-01`](../review-snapshots-2026-11-01/README.md).
Outputs below are setup report codes. Paths, prompts and transcripts are left
out as AGENTS.md requires.

## What was run

- Date: 2026-12-21, one run, on a real Mac.
- Host: macOS 26.7.4, `arm64`, APFS. Git: Apple Git 2.54.0 from `/usr/bin/git`
  (the Command Line Tools were installed and selected). Node.js 24.21.0.
- Subject: a development build of the branch, not an npm artifact. The tree
  object of the built commit is `e19177ee9d749db8e9b96535cf2bb738bd9a9aa5`,
  server version string `0.23.2`.
- Isolation: a separate mode-`0600` configuration with one `host` source alias
  and one `snapshot` alias, and a disposable source repository with three
  commits (named H1 for the newest, B1 for its parent, B2 for the parent of B1).
  No alias or file of the operator's own configuration was used. The slot lives
  under the home directory by design, so the run created and removed one slot
  there.
- Read-only profile `l2-review` (local provider, thinking off, no extension
  tools, no external MCP server). Sessions were started and closed by a plain
  MCP stdio client. No prompt was sent, so no provider request was made.

## Setup acceptance

Each line is one `pi-session-mcp-setup --snapshot <alias> …` call.

| Step | Arguments | Result |
| --- | --- | --- |
| Source mode (a `--repo` call, not `--snapshot`) | `--repo <src> --mode host --accept-host-writes --apply` | `mode_applied`, exit 0 |
| Snapshot mode (a `--repo` call, not `--snapshot`) | `--repo <snap> --mode snapshot --source <src> --apply` | `mode_applied`, exit 0 |
| Plan | `--head H1 --base B1` | `snapshot_planned`, exit 0 |
| Apply | `--head H1 --base B1 --apply` | `snapshot_applied`, exit 0 |
| Same target | `--head H1 --base B1 --apply` | `unchanged`, exit 0 |
| Retarget plan | `--head B1 --base B2` | `snapshot_planned`, exit 0 |
| Retarget | `--head B1 --base B2 --apply` | `snapshot_applied`, exit 0; slot `HEAD` was B1 |
| Modified slot | tracked edit to `README.md` in the slot, then `--head H1 --base B1 --apply` | `snapshot_modified`, exit 1; the edit was still present |
| Discard | `--head H1 --base B1 --apply --discard` | `snapshot_applied` and `snapshot_discarded`, exit 0; the edit was gone and the slot `HEAD` was H1 |
| Remove a modified slot | after the session check below left a tracked edit: `--remove` | `snapshot_modified`, exit 1 |
| Discard again | `--head H1 --base B1 --apply --discard` | `snapshot_applied` and `snapshot_discarded`, exit 0 |
| Remove | `--remove` | `snapshot_removed`, exit 0; the worktree and `state.json` were absent and the source repository listed no worktree for the slot |
| Plan writes nothing | `--head H1 --base B1` after the removal | `snapshot_planned`, exit 0; no worktree appeared |
| Remove again | `--remove` | `absent`, exit 0 |

The slot root keeps its `slot.lock` after a removal. That is the contract: the
lock file is never deleted.

## Sessions and the slot lock

| Step | Result |
| --- | --- |
| `pi_session_start` on the materialized alias with `l2-review` | `ok`, state `idle`, `snapshot { base, head, tree }` reported, `head` equal to H1 and `base` equal to B1 |
| A second `pi_session_start` on the same alias | `ok`: the slot is shared |
| `--remove` while both sessions were open | `snapshot_busy`, exit 1 |
| Retarget `--apply` while both were open | `snapshot_busy`, exit 1; the slot `HEAD` stayed H1 |
| One session closed, retarget `--apply` | `snapshot_busy`, exit 1: one holder is enough |
| Both closed, retarget `--apply` | `snapshot_applied`, exit 0; slot `HEAD` was B1 |
| `pi_session_start` on a slot with a tracked edit | refused with `snapshot_modified` |

## Doctor

Offline Doctor against the isolated configuration after the removal: 11 checks
ok, 1 warning, no error. `snapshot_path_mismatch` and `snapshot_incomplete`
were ok and `snapshot_unavailable` was a warning, as for an unmaterialized
slot.

## What this run does not show

- No macOS CI result as of this run. The `macos-15` and `macos-26` jobs are
  tracked by the pull request of the change, which ran them later. The real-Git
  test files ran on this Mac first (56 tests in the four snapshot test files,
  all passing).
- No controller review through a real client. No Claude Code or Codex session
  reviewed a commit on the snapshot, so the controller-visible `Target` binding
  and the wake path were not exercised on macOS.
- No Mac without the Command Line Tools. The `/usr/bin/git` shim then exits with
  an error and may show an installation dialog; the refusal code depends on the
  first Git call that runs. This is untested.
- No Git from a user-owned Xcode. Only the root-owned Command Line Tools Git was
  behind the shim.
- No Intel Mac and no npm-published artifact.
- Lock contention was exercised between sessions and setup, not between two
  setup processes.
