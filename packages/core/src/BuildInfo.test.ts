import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { BuildInfo } from "./BuildInfo";

const decode = Schema.decodeUnknownSync(BuildInfo);

describe("BuildInfo", () => {
  it("accepts release and dev builds", () => {
    expect(decode({ kind: "release" })).toEqual({ kind: "release" });

    expect(decode({ kind: "dev", instance: "default", branch: null })).toEqual({
      kind: "dev",
      instance: "default",
      branch: null,
    });
  });

  it("rejects a dev build without an instance", () => {
    expect(() =>
      decode({ kind: "dev", instance: "", branch: "main" }),
    ).toThrow();
  });
});
