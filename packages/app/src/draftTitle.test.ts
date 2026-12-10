import { describe, expect, it } from "vitest";
import { draftTitle } from "./draftTitle.ts";

describe("draftTitle", () => {
  it("uses the title when there is one", () => {
    expect(draftTitle({ title: "Billing app", text: "Build it" })).toBe(
      "Billing app",
    );
  });

  it("falls back to the first line of the text, shortened", () => {
    expect(draftTitle({ title: null, text: "\n  Fix the build\nmore" })).toBe(
      "Fix the build",
    );

    expect(draftTitle({ title: null, text: "x".repeat(80) })).toHaveLength(60);
  });

  it("says untitled when there's no text", () => {
    expect(draftTitle({ title: "  ", text: "" })).toBe("Untitled draft");
  });
});
