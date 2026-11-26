import { describe, expect, it } from "vitest";
import { greet } from "./greet";

describe("greet", () => {
  it("greets a valid name", () => {
    expect(greet({ name: " Ada " })).toEqual({ message: "Hello, Ada." });
  });

  it("rejects invalid renderer input", () => {
    expect(() => greet({ name: "" })).toThrow();
    expect(() => greet("Ada")).toThrow();
  });
});
