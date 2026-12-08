# Pre-release checks on the 0.23.2 release candidate (2026-12-06)

Level 1, Level 2 and three targeted live checks on the release candidate
`4ada592` of `0.23.2`, run on 2026-12-06 from 15:29 to 15:40 UTC on Linux 7.3
(`x64`) with Node.js `26.14.0`, npm `12.2.3`, Git `2.56.1`, Codex CLI
`0.171.0` and Claude Code `2.1.337`. The release moves the Pi SDK family from
`1.6.0` to `1.8.0` and fixes a test helper; it changes no runtime source. The
live checks used real providers on the packed tarball, driven by a scripted
MCP client. They are not a Level 3 cycle: neither real client took part in a
live turn, and there is no full live cycle on Pi SDK `1.8.0`. A result for this
build is not evidence for another one. The record commits change files that
the package contains (`docs/`, the README and the changelog), so Level 1 and
the packed-tarball Level 2 were repeated on the head commit of the release pull
request. The pull request names that head, its results, the `dist/` digest and
the tarball checksum; this file does not hold the checksum, because recording
it here would change the archive that it describes. The summary is in the
[acceptance record](../../acceptance.md#v0232-pre-release-acceptance).

## Candidate

- `4ada592` is the version commit `chore(release): 0.23.2` of the branch
  `chore/release-0.23.2`, on top of `main` at `bc7f5ca` (merge of
  [#326](https://github.com/blackpenguin-labs/pi-session-mcp/pull/326)). Below it
  are a roadmap commit (Sprint 30 and the `0.23.0` and `0.23.1` releases) and
  the SDK commit.
- Since `v0.23.1`, `main` gained three merged pull requests:
  [#323](https://github.com/blackpenguin-labs/pi-session-mcp/pull/323) (the
  post-release records of `0.23.1`),
  [#325](https://github.com/blackpenguin-labs/pi-session-mcp/pull/325) (Pi SDK
  `1.7.0`, which no release shipped, and the lockfile patch of `ws`) and
  [#326](https://github.com/blackpenguin-labs/pi-session-mcp/pull/326) (the test
  helper of [#322](https://github.com/blackpenguin-labs/pi-session-mcp/issues/322)).
- `git diff v0.23.1 4ada592 -- src scripts skills` is empty. A `tools/list`
  comparison of the installed `0.23.1` and the candidate under the same
  temporary configuration returned the same eight tools; their definitions are
  equal except for the version constant, and the top-level fields of
  `pi_capabilities_get` are the same.
- A review of the three commits by another model family (`gpt-6.1-sol`,
  read-only with the sandbox shell, reading the commits through Git) reported
  `NON_BLOCKING_ONLY` with two documentation findings: the Sprint 30 record
  called Doctor passed although it exited with `2` for `config_missing`, and
  the roadmap entry left out that the missing targeted live check is one on a
  provider. Both were checked against the records and fixed in the roadmap
  commit. The branch was rebased for that, so the commits became `4f33782`,
  `1e6eb21` and `bc91441`. `bc91441` differs from `4ada592` only in
  `docs/roadmap.md` and the Sprint 30 record, and `dist/` is the same. The
  checks below ran on `4ada592`.

## Level 1

Run in the release worktree of the candidate, after `npm ci`, in the order CI
uses. The checkout held only the committed candidate afterwards.

| Command | Exit | Result |
| --- | ---: | --- |
| `npm ci` | 0 | |
| `npm run typecheck` | 0 | |
| `npm run build:cli` | 0 | |
| `NODE_OPTIONS=--unhandled-rejections=strict npm test` | 0 | 203 files, 5498 passed, 15 skipped, 53 s |
| `npm run build` | 0 | |
| `npm run --silent doctor -- --json` | 2 | `packageVersion` `0.23.2`; `config_missing` because no configuration was set, every other check `ok` |
| `npm audit` | 1 | 2 low: `minimatch` `11.0.6` to `11.0.9` ([GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w)) and `@earendil-works/pi-coding-agent` `>=1.8.0`, which depends on it; the offered fix installs `pi-coding-agent` `1.7.0` |
| `npm audit --omit=dev` | 1 | the same advisory |
| `git diff --check` | 0 | |
| `git status --short` | 0 | no output |

The SHA-256 over the sorted per-file SHA-256 list of `dist/` is
`530b7f87ba0ff04449c7c6b2559ead824977de0952fa7be6005267440f184bd8`.

Level 1 and the release precondition require 0 vulnerabilities. The changelog
names the remaining advisory and why no override is set; whether it blocks the
release is the maintainer's decision.

## Level 2

| Run | Exit | Checks | Time |
| --- | ---: | --- | ---: |
| Working tree, delivery off | 0 | 160 of 160 | 36 s |
| Working tree, `--events spool` | 0 | 228 of 228 | 37 s |
| Packed tarball, delivery off | 0 | 160 of 160 | 36 s |
| Packed tarball, `--events spool` | 0 | 228 of 228 | 37 s |

- The tarball was packed in a fresh clone of the candidate after `npm ci`.
  `npm pack` listed 1086 files and no `docs/superpowers/` file. It was
  installed with `npm install -g --prefix` into a fresh prefix from
  `mktemp -d` below the home cache directory. The `dist/` digest of the clone
  and of the installed package equals the one above.
- The global install resolves the SDK family at `1.8.0`, `minimatch` at
  `11.0.9` and `cross-spawn` at `7.1.2`.
- Each run covered the four targets (Codex `user`; Claude Code `user`,
  `project` and `local`), reported the real registrations unchanged, no
  leftover process, the leak check passed over 36 reports and the build
  unchanged, and removed its disposable directory. The prefix and the clone
  were removed.

## Targeted live checks

### Build and isolation

- The tarball of the packed Level 2 was installed into another fresh prefix.
  Its `dist/` digest is the one above, and it resolves the SDK family at
  `1.8.0`. Every server below ran from that prefix and reported version
  `0.23.2`.
- The checks used their own temporary configuration with two aliases on
  synthetic Git repositories created for them, history off, no routing file
  and no event delivery. Two profiles:
  - a `read-only` profile on `openai` `gpt-6-luna`, thinking `low`, with
    `maxTurnSeconds` `600` and one external MCP server: the repository's stdio
    fixture server `test/fixtures/mcp-stdio-server.mjs`, started by absolute
    paths, with only `echo_note` granted;
  - a `coding` profile on `deepseek` `deepseek-flash`, thinking `high`, with
    `maxTurnSeconds` `1200`.
- No credential entered a configuration, a prompt or a record.
- Writer roots and setup ownership follow `HOME`, as in the
  [0.22.2 checks](../release-0.22.2-2026-11-17/README.md#isolation), so the
  test writer lived in the real writer root under a test alias and was removed
  at the end. Before and after the checks, the main configuration, its
  `execution-modes.json` and `routing.json`, the setup ownership state and the
  MCP registrations of Claude Code and Codex had the same digests, the real
  writer set was the same, and no container and no lease of a test alias was
  left. The real session history held no session of the test aliases.
- A scripted MCP client (the MCP SDK's `Client` over `StdioClientTransport`)
  drove the server. The checks do not show how Claude Code or Codex behave
  with this build.
- The checks ran five provider turns: two on `openai`, three on `deepseek`.

### Read-only turn with an external MCP tool

- Doctor on the test configuration exited with `1`, with only
  `workspace_mode_unset` for the two aliases.
- The session started with the configured provider, model and thinking level.
  The prompt asked for a random token from the fixture's README and a call of
  `mcp_fixture_echo` with a second random value.
- The turn completed in 6 seconds with `completion: "stop"` and `truncated`
  `false`. The answer held both values exactly: the token, and the tool's text
  `note:<value>`.
- The fixture server's own log shows `initialize` with the requested protocol
  version `2025-11-25`, three `tools/list` pages with 10 tools, and exactly one
  `tools/call`: `echo_note` with the second value. After the session closed,
  the child process exited with `0`. The session list was empty.

### Coding turn on a container writer, with collection

- Provisioning: `--repo <alias> --mode container --writers 1 --profiles
  <coding profile> --image node --network pasta --base main`. The dry run
  planned the mode and the writer; with `--apply` it reported
  `mode_applied`, `writer_provisioned`, `writer_accepted` and
  `controllers_restart_required` in 6 seconds. `--writer <name> --verify`
  reported `mcp_verified`.
- The start result named the writer and the base `refs/heads/main` at the
  fixture's base commit, with `freshness: current`.
- Task: a `clamp` function that rejects non-finite arguments with a
  `TypeError` and an inverted range with a `RangeError`, its tests with
  `node:test`, `npm test`, one commit, and a report in the agreed form. The
  turn completed in 8 seconds with `completion: "stop"`. The report said
  `STATUS: DONE`, named one commit and `npm test` with exit `0`.
- Before collection, `--writer <name> --inspect` reported
  `writer_uncollected` with one commit and exited with `1`.
  `--collect --apply` reported `writer_collected`, and the collected ref held
  exactly the reported commit.
- Oracle, run by the controller on a clean extract of the commit: its parent
  is the base commit; it adds exactly the two required files; `node --test`
  exited with `0`; nine value and error cases hold (inside, below and above
  the range and equal bounds; `NaN`, `-Infinity`, a string and `undefined` as
  `TypeError`; `min > max` as `RangeError`); and the new tests kill three
  mutants (no `RangeError`, a return before the `TypeError`, no upper bound).
- `--finish --apply` reported `writer_reset`, and `--inspect` then reported
  `writer_clean` and exited with `0`.

### Abort next to a running session

- One server, two sessions: a coding session on the reset writer (base
  `current`) and a read-only session on the read-only fixture.
- The coding turn ran `sleep 90 && echo done > <marker>` in the writer. The
  `sleep` appeared in the host's process table 1.1 seconds after the prompt.
  The read-only turn was then prompted and was running.
- `pi_session_abort` returned after 11 ms with the session `idle`. The
  `sleep` was gone at the first check, 513 ms later. The turn read
  `aborted` with no `abortReason`, 2.6 seconds after it started.
- The read-only turn kept running and completed 2.3 seconds after the abort,
  with `completion: "stop"` and the expected token.
- 100 seconds after the `sleep` started, past its end, a follow-up turn in the
  aborted session completed with `completion: "stop"` and reported the marker
  absent. Both sessions were listed `idle`, both closed, and the list was
  empty. After the server ended, `--inspect` reported `writer_clean` with every
  counter at `0`: the marker was not written and the clone held no other
  change.
- A first attempt is void. The harness did not set the host variable from
  which the read-only profile's `envFrom` takes the MCP server's environment,
  so the read-only start failed with `external_mcp_unavailable`, the
  documented result for an absent `envFrom` source. That attempt's coding
  session was never prompted, the server ended with the harness, and the writer
  reported `writer_clean` afterwards. The check above is the second attempt,
  with the variable set.

### Cleanup

- `--writer <name> --remove` reported `writer_removed`; no container, volume
  or writer directory of the test alias was left.
- The removed writer's empty lease lock file stayed, as the lock files of
  writers removed earlier do. It was not held and was removed by hand.
- The prefix, the fixtures and the temporary configuration were removed.

## Not covered

- A Level 3 cycle on Pi SDK `1.8.0`, and any live turn through Claude Code or
  Codex with this build.
- An abort during a coding session's `read`, a profile with
  `maxOutputTokens`, tier routing with routed starts, a provider store with a
  stored key and the Claude Code wake, each against a real provider.
- Review snapshots, two writers in parallel, the server host, and macOS
  outside CI.
- An upgrade from `0.23.1` to the candidate and back in a temporary
  installation.
- The published-release Level 2 and the upgrades of the real installations,
  which follow after publishing.
