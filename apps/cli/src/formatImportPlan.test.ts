import { describe, expect, it } from "vitest";
import { formatImportPlan } from "./formatImportPlan.ts";

const plan = {
  added: ["new"],
  updated: [{ slug: "forum", fields: ["description", "tags"] as const }],
  removed: ["old"],
  unchanged: 3,
};

describe("formatImportPlan", () => {
  it("lists a dry run's adds, updates and removals without claiming changes", () => {
    expect(formatImportPlan(plan, true)).toBe(
      [
        "+ new",
        "~ forum (description, tags)",
        "- old",
        "Dry run, nothing changed: 1 added, 1 updated, 1 removed, 3 unchanged.",
      ].join("\n"),
    );
  });

  it("says what an import changed", () => {
    expect(formatImportPlan(plan, false).split("\n").at(-1)).toBe(
      "Imported: 1 added, 1 updated, 1 removed, 3 unchanged.",
    );
  });

  it("says when there's nothing to change", () => {
    expect(
      formatImportPlan(
        { added: [], updated: [], removed: [], unchanged: 2 },
        true,
      ),
    ).toBe("Nothing to change: 0 added, 0 updated, 0 removed, 2 unchanged.");
  });
});
