import { describe, expect, it } from "vitest";
import { parseStatus } from "./parseStatus.ts";

describe("parseStatus", () => {
  it("reads the branch, upstream, ahead and behind, and changes", () => {
    const stdout = [
      "# branch.oid abc",
      "# branch.head main",
      "# branch.upstream origin/main",
      "# branch.ab +2 -1",
      "1 .M N... 100644 100644 100644 a b src/my file.ts",
      "2 R. N... 100644 100644 100644 a b R100 new.ts\told.ts",
      "? notes.md",
      "",
    ].join("\n");

    expect(parseStatus(stdout)).toEqual({
      branch: "main",
      upstream: "origin/main",
      ahead: 2,
      behind: 1,
      changes: [
        { code: " M", path: "src/my file.ts" },
        { code: "R ", path: "new.ts" },
        { code: "??", path: "notes.md" },
      ],
    });
  });

  it("reads a detached HEAD without an upstream", () => {
    expect(parseStatus("# branch.head (detached)\n")).toMatchObject({
      branch: null,
      upstream: null,
      ahead: 0,
      behind: 0,
    });
  });
});
