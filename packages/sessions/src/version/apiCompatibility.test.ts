import { describe, expect, it } from "vitest";
import { API_VERSION } from "./API_VERSION.ts";
import { apiCompatibility } from "./apiCompatibility.ts";
import { MIN_API_VERSION } from "./MIN_API_VERSION.ts";

describe("apiCompatibility", () => {
  it("talks when the ranges overlap", () => {
    expect(apiCompatibility({ apiVersion: API_VERSION })).toBe("compatible");
    expect(
      apiCompatibility({
        apiVersion: API_VERSION + 1,
        minApiVersion: API_VERSION,
      }),
    ).toBe("compatible");

    expect(
      apiCompatibility({
        apiVersion: MIN_API_VERSION,
        minApiVersion: MIN_API_VERSION - 1,
      }),
    ).toBe("compatible");
  });

  it("says which side is behind when they don't", () => {
    expect(apiCompatibility({ apiVersion: MIN_API_VERSION - 1 })).toBe(
      "updateServer",
    );

    expect(apiCompatibility({ apiVersion: API_VERSION + 1 })).toBe(
      "updateClient",
    );
  });
});
