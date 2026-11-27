import { describe, expect, it } from "vitest";
import { deriveTitle } from "./deriveTitle";

describe("deriveTitle", () => {
  it("uses the first line", () => {
    expect(deriveTitle("  Fix the build\nIt fails on CI")).toBe(
      "Fix the build",
    );
  });

  it("shortens long lines", () => {
    const title = deriveTitle("a".repeat(100));
    expect(title).toHaveLength(60);
    expect(title.endsWith("…")).toBe(true);
  });
});
