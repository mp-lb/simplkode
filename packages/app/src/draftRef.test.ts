import { describe, expect, it } from "vitest";
import { draftRef } from "./draftRef.ts";

describe("draftRef", () => {
  it("is the start of the id after draft:", () => {
    expect(draftRef("draft:07db0fe8-1c2d-4e5f-8a9b-0c1d2e3f4a5b")).toBe(
      "07db0fe8",
    );

    expect(draftRef("draft:0123456789abcdef0123456789abcdef")).toBe("01234567");
  });
});
