import { describe, expect, it } from "vitest";
import { buildInfoSchema } from "./buildInfoSchema";

describe("buildInfoSchema", () => {
  it("accepts release and dev builds", () => {
    expect(buildInfoSchema.parse({ kind: "release" })).toEqual({
      kind: "release",
    });

    expect(
      buildInfoSchema.parse({ kind: "dev", instance: "default", branch: null }),
    ).toEqual({ kind: "dev", instance: "default", branch: null });
  });

  it("rejects a dev build without an instance", () => {
    expect(
      buildInfoSchema.safeParse({ kind: "dev", instance: "", branch: "main" })
        .success,
    ).toBe(false);
  });
});
