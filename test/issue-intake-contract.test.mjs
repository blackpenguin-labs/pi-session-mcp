import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const guide = read("docs/issue-intake.md");
const prTemplate = read(".github/pull_request_template.md");
const issueBody = guide.match(/^```markdown\n([\s\S]*?)^```$/m)[1];
const issueNumber = 42;
const path = "docs/tool-contracts.md";
const facts = {
  open: true,
  trustedAuthor: true,
  automationGenerated: false,
  documentationOnly: true,
  scopeClear: true,
  criteriaVerifiable: true,
  extraIssueReferences: false,
  trackedRegularPaths: new Set([path]),
  completedIssues: new Set(["#41"]),
};

// An oracle for the examples only. Repository and maintainer judgments are
// fixture inputs, including path resolution and the existing author check.
function qualifiesIssue(body, observed) {
  const sections = body.trim().split(/^### /m).slice(1);
  const fields = new Map(sections.map((section) => {
    const newline = section.indexOf("\n");
    return [section.slice(0, newline), section.slice(newline + 1).trim()];
  }));
  const required = ["Kind", "Goal", "Done when", "Scope", "Write areas", "Blocked", "Dependencies", "Risk"];
  if (fields.size !== sections.length || required.some((name) =>
    !fields.get(name) || fields.get(name) === "_No response_")) return false;

  const paths = fields.get("Write areas").split("\n");
  const dependency = fields.get("Dependencies");
  return observed.open && observed.trustedAuthor && !observed.automationGenerated &&
    observed.documentationOnly && observed.scopeClear && observed.criteriaVerifiable &&
    !observed.extraIssueReferences &&
    fields.get("Kind") === "Documentation" &&
    fields.get("Blocked") === "no" && fields.get("Risk") === "low" &&
    new Set(paths).size === paths.length &&
    paths.every((file) => observed.trackedRegularPaths.has(file)) &&
    (dependency === "none" || (
      /^#[1-9][0-9]*$/.test(dependency) &&
      dependency !== `#${issueNumber}` &&
      observed.completedIssues.has(dependency)
    ));
}

describe("synthetic issue intake", () => {
  it("uses the optional fields of the maintenance form", () => {
    const form = read(".github/ISSUE_TEMPLATE/03-task.yml");
    for (const [id, label] of [
      ["write_areas", "Write areas"], ["blocked", "Blocked"],
      ["dependencies", "Dependencies"], ["risk", "Risk"],
    ]) {
      const field = form.split(/^  - type: /m).find((entry) => entry.includes(`    id: ${id}\n`));
      expect(field).toContain(`      label: ${label}\n`);
      expect(field).not.toMatch(/required: true|default:/);
    }
    expect(form).toContain('        - "no"\n        - "yes"');
    expect(form).toContain("        - low\n        - higher");
  });

  it("qualifies the published example with no dependency or a completed local issue", () => {
    expect(read(path)).toMatch(/^## Capability discovery$/m);
    expect(qualifiesIssue(issueBody, facts)).toBe(true);
    expect(qualifiesIssue(issueBody.replace("\nnone\n", "\n#41\n"), facts)).toBe(true);
  });

  it.each([
    ["legacy body", /### Write areas[\s\S]*/, ""],
    ["duplicate field", "### Blocked", "### Blocked\n\nno\n\n### Blocked"],
    ["blocked task", "\nno\n", "\nyes\n"],
    ["unanswered field", "\nno\n", "\n_No response_\n"],
    ["higher risk", "\nlow\n", "\nhigher\n"],
    ["glob", `\n${path}\n`, "\ndocs/*.md\n"],
    ["parent traversal", `\n${path}\n`, "\ndocs/../README.md\n"],
    ["absolute path", `\n${path}\n`, `\n/${path}\n`],
    ["duplicate path", `\n${path}\n`, `\n${path}\n${path}\n`],
    ["unconfirmed dependency", "\nnone\n", "\n#40\n"],
    ["self dependency", "\nnone\n", "\n#42\n"],
    ["external dependency", "\nnone\n", "\nother/project#41\n"],
    ["multiple dependencies", "\nnone\n", "\n#41, #40\n"],
  ])("routes %s to manual intake", (_name, from, to) => {
    expect(qualifiesIssue(issueBody.replace(from, to), facts)).toBe(false);
  });

  it.each([
    ["a closed issue", { open: false }],
    ["an author outside existing trust", { trustedAuthor: false }],
    ["an automation-generated issue from an otherwise trusted author", { automationGenerated: true }],
    ["a second reference in scope or references", { extraIssueReferences: true }, "#41"],
    ["a risk declaration that conflicts with the work", { documentationOnly: false }],
    ["a contradictory scope", { scopeClear: false }],
    ["an uncheckable criterion", { criteriaVerifiable: false }],
    ["a path that cannot be confirmed as a tracked regular file", { trackedRegularPaths: new Set() }],
    ["a dependency that is open, canceled, or inaccessible", { completedIssues: new Set() }, "#41"],
  ])("routes %s to manual intake", (_name, overrides, dependency = "none") => {
    const body = issueBody.replace("\nnone\n", `\n${dependency}\n`);
    expect(qualifiesIssue(body, { ...facts, ...overrides })).toBe(false);
  });
});

describe("synthetic PR qualification", () => {
  it.each([
    ["one matching issue", "Closes #42", true],
    ["a filled-in PR template", prTemplate.replace(/^Closes #$/m, "Closes #42"), true],
    ["multiple issues", "Closes #42. Closes #43.", false],
    ["multiple visible issues around a comment", "Closes #42\n<!-- Template note -->\nCloses #43", false],
    ["duplicate issue", "Closes #42\nFixes #42", false],
    ["mismatch", "Closes #43", false],
    ["external issue", "Closes other/project#42", false],
    ["ambiguous list", "Closes #42, #43", false],
    ["missing issue", "Closes #", false],
  ])("handles %s", (_name, body, expected) => {
    // Match comments and directives as separate spans in the synthetic Markdown.
    const spans = body.matchAll(/<!--[\s\S]*?-->|(?<standalone>^Closes #[1-9][0-9]*$)|(?<other>\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+(?:[#]|\S+[#/])\S*)/gim);
    const closingDirectives = [...spans].filter(({ groups }) => groups.standalone || groups.other);
    expect(closingDirectives.length === 1 &&
      closingDirectives[0].groups.standalone === `Closes #${issueNumber}`).toBe(expected);
  });

  it("keeps the manual PR template and native verify requirements", () => {
    expect(prTemplate).toContain("Closes #12. Closes #13.");
    expect(prTemplate).toContain("tested commit, exact command or CI job, result and evidence");
    expect(prTemplate).toContain("A skipped check is NOT RUN, not PASS");
    expect(prTemplate).toContain("Review applies only to the current PR head");
    expect(prTemplate).toContain("Independent reviews:");

    const workflow = read(".github/workflows/ci.yml");
    const verify = workflow.split(/^  verify:\n/m)[1];
    expect(verify).toMatch(/^    needs: \[test, secrets\]\n    if: always\(\)/);
    expect(verify).toContain('test "$TEST_RESULT" = success && test "$SECRETS_RESULT" = success');
  });

  const evidence = {
    draft: false, independent: true, reviewAtHead: true, checksAtHead: true,
    verify: "success", matrix: "success", secrets: "success",
  };

  it.each([
    ["all required evidence", {}, true],
    ["a draft shortcut", { draft: true }, false],
    ["a missing independent review", { independent: false }, false],
    ["a stale review", { reviewAtHead: false }, false],
    ["a stale test run", { checksAtHead: false }, false],
    ["a missing verdict", { verify: undefined }, false],
    ["a skipped test matrix", { matrix: "skipped" }, false],
    ["a canceled secret scan", { secrets: "cancelled" }, false],
  ])("handles %s", (_name, overrides, expected) => {
    const result = { ...evidence, ...overrides };
    expect(!result.draft && result.independent && result.reviewAtHead &&
      result.checksAtHead && [result.verify, result.matrix, result.secrets]
        .every((status) => status === "success")).toBe(expected);
  });
});
