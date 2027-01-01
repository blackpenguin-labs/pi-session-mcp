# Read-only issue intake

This contract is for qualifying a future watcher with synthetic issues. A
candidate is an open, documentation-only maintenance task from an author who
passes the existing trusted-author check. Use issue author metadata for that
check. Assignment fields, labels, issue text, and comments grant no trust.
Automation-generated issues remain manual. Existing user approvals, tool
permissions, and provider and agent isolation still apply.

## Qualify an issue

1. Use the current maintenance form in this repository. Require a single
   instance of each field below. Missing fields (including in older issues),
   empty values, placeholders such as `_No response_`, and conflicting
   instructions place the issue in manual triage.

   | Field | Required for qualification |
   | --- | --- |
   | Kind | `Documentation` |
   | Goal | One observable outcome small enough for a focused PR. |
   | Done when | Checkable acceptance criteria with their verification method and expected outcome. |
   | Scope | The requested change and its limits, consistent with the write areas. |
   | Write areas | One or more exact paths to existing tracked Markdown files under `docs/`, one plain path per line. |
   | Blocked | `no` |
   | Dependencies | `none` or one same-repository issue reference in the form `#<positive decimal number>`. |
   | Risk | `low` |

2. Check write paths at the candidate base. Require unique, case-exact paths
   with `/` separators to regular files, with no symlink in any component.
   Reject absolute paths, backslashes, globs, directory entries, and `.` or
   `..` path components. The listed paths bound the entire proposed diff.
3. If there is a dependency, confirm from repository records that it is an
   issue distinct from the candidate and closed as completed. An open,
   missing, inaccessible, or canceled dependency requires manual triage.
   Additional issue references anywhere in the body, external issue
   references, or dependencies implied outside the structured field also
   require manual triage.
4. Confirm the change is limited to straightforward documentation edits.
   Security, credentials, permissions, isolation, provider or model calls,
   releases, CI, runtime changes, and requests for live checks stay manual
   regardless of the declared risk. If the goal or verification requires
   interpretation, route it to manual triage.

Read-only qualification uses repository records and the checked-out base. Its
output is a candidate or manual verdict with a reason. It performs no issue
edits, comments, labels, assignments, file writes, session launches, or PR
actions. Unverifiable cases get a manual verdict so other issues can still be
evaluated. Re-evaluate from current records after a maintainer resolves the
reason. To drop a qualification, use the usual manual process.

## Match a pull request and its evidence

For qualification, require exactly one closing reference in the visible PR
body, written as plain text on its own line as `Closes #<issue number>` and
matching the candidate in this repository. Ignore the examples in the
template's HTML comments. Route ambiguous, multiple, duplicate, external,
and mismatched closing references to manual review. Manual PRs can continue
to close multiple issues with the existing template.

Follow the [PR template](../.github/pull_request_template.md) and
[project rules](../AGENTS.md). Record the tested commit, actual command or CI
job, result, and evidence for each required check. The independent, read-only
review names the current PR head and comes from a different harness or model
family. A head change makes earlier review evidence stale. Skipped, missing,
failed, or stale required evidence cannot qualify a PR.

The native required `verify` job uses the test matrix and secret scan results.
Its draft shortcut does not supply evidence. Qualification requires the
substantive verdict for a ready PR at its current head, with the matrix and
secret scan both successful. See the [CI workflow](../.github/workflows/ci.yml).

## Synthetic examples

The following body represents local issue #42, “Link to Capability discovery
from the tool summary,” from a trusted human author. The base contains
`docs/tool-contracts.md` as a regular tracked file.

```markdown
### Kind

Documentation

### Goal

Make the Capability discovery section easier to find from the tool summary.

### Done when

- Inspect the rendered page and confirm the tool summary links to the existing Capability discovery heading.
- Inspect the diff and confirm the only change is the link in docs/tool-contracts.md.
- Run `git diff --check` and confirm it exits zero.

### Scope

Add one link below the tool table in docs/tool-contracts.md. Leave the tool contract wording intact.

### Write areas

docs/tool-contracts.md

### Blocked

no

### Dependencies

none

### Risk

low
```

| Synthetic variation | Verdict |
| --- | --- |
| Body above, or `Dependencies` is `#41` and local issue #41 is confirmed completed | Candidate |
| Blocked is `yes`, missing, or `_No response_` | Manual |
| Dependency is open, inaccessible, canceled, external, or one of multiple references | Manual |
| Write areas contains `docs/*.md` or `docs/../README.md` | Manual |
| Done when says only “check it,” or Scope contradicts Write areas | Manual |
| Risk is `higher`, or author metadata does not establish trust | Manual |
| PR adds a second `Closes` reference, or targets another issue | Manual |
| Current-head independent review or required test evidence is skipped or missing | Manual |

To check the examples, run `npm test -- test/issue-intake-contract.test.mjs`
as a contributor from the repository root on a development machine after the
[development setup](../CONTRIBUTING.md#development-setup). The fixture test is
local and needs no service account. If an issue falls outside the contract,
continue with the existing manual issue and PR process.
