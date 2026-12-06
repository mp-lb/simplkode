import { describe, expect, it } from "vitest";
import { quickChatTitle } from "./quickChatTitle.ts";

describe("quickChatTitle", () => {
  it("uses the first non-blank line", () => {
    expect(quickChatTitle("\n  What is a monad?  \nMore detail")).toBe("What is a monad?");
  });

  it("shortens long lines", () => {
    const title = quickChatTitle("x".repeat(200));
    expect(title).toHaveLength(80);
    expect(title.endsWith("…")).toBe(true);
  });
});
