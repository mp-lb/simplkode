import { describe, expect, it } from "vitest";
import { tidyLabel } from "./tidyLabel.ts";

describe("tidyLabel", () => {
  it("keeps a short label as it is", () => {
    expect(tidyLabel("cli chaos")).toBe("cli chaos");
  });

  it("drops quotes, trailing punctuation and extra spaces", () => {
    expect(tidyLabel('  "http 403\n incident."  ')).toBe("http 403 incident");
  });

  it("cuts a long label at a word", () => {
    const label = tidyLabel(
      "add a todo button to the frontend and wire it to the backend",
    );
    expect(label).toBe("add a todo button to the frontend and");
    expect(label.length).toBeLessThanOrEqual(40);
  });

  it("cuts a label with no spaces at the limit", () => {
    expect(tidyLabel("x".repeat(60))).toBe("x".repeat(40));
  });
});
