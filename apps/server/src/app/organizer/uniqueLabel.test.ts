import { describe, expect, it } from "vitest";
import { uniqueLabel } from "./uniqueLabel.ts";

describe("uniqueLabel", () => {
  it("keeps a label no other session has", () => {
    expect(uniqueLabel("cli chaos", ["frontend bonanza"])).toBe("cli chaos");
  });

  it("numbers a label another session has, ignoring case", () => {
    expect(uniqueLabel("cli chaos", ["CLI Chaos", "cli chaos 2"])).toBe(
      "cli chaos 3",
    );
  });
});
