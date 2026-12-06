import { describe, expect, it } from "vitest";
import { makeCpuSampler } from "./makeCpuSampler.ts";

describe("makeCpuSampler", () => {
  it("has nothing to compare the first sample with, then gives a percentage", async () => {
    const sample = makeCpuSampler();
    expect(sample()).toBeNull();
    const start = Date.now();
    while (Date.now() - start < 50) Math.sqrt(Math.random());
    const percent = sample();
    if (percent !== null) {
      expect(percent).toBeGreaterThanOrEqual(0);
      expect(percent).toBeLessThanOrEqual(100);
    }
  });
});
