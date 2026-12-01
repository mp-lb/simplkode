import { describe, expect, it } from "vitest";
import { isInside } from "./isInside.ts";

describe("isInside", () => {
  it("is true only for paths below the folder", () => {
    expect(isInside("/a/wt", "/a/wt/app/one")).toBe(true);
    expect(isInside("/a/wt", "/a/wt")).toBe(false);
    expect(isInside("/a/wt", "/a/wt-other/one")).toBe(false);
    expect(isInside("/a/wt", "/a/wt/../x")).toBe(false);
  });
});
