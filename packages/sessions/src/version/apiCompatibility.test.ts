import { describe, expect, it } from "vitest";
import { API_VERSION } from "./API_VERSION.ts";
import { apiCompatibility } from "./apiCompatibility.ts";

describe("apiCompatibility", () => {
  it("says which side is behind", () => {
    expect(apiCompatibility(API_VERSION)).toBe("compatible");
    expect(apiCompatibility(API_VERSION - 1)).toBe("updateServer");
    expect(apiCompatibility(API_VERSION + 1)).toBe("updateClient");
  });
});
