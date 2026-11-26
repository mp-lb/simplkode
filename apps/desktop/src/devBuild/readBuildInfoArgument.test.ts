import { describe, expect, it } from "vitest";
import { buildInfoArgument } from "./buildInfoArgument";
import { readBuildInfoArgument } from "./readBuildInfoArgument";

const dev = { kind: "dev", instance: "default", branch: "main" } as const;

describe("readBuildInfoArgument", () => {
  it("reads the build identity from the command line", () => {
    expect(
      readBuildInfoArgument([
        "electron",
        `${buildInfoArgument}${JSON.stringify(dev)}`,
      ]),
    ).toEqual(dev);
  });

  it("treats a missing or invalid identity as a release", () => {
    expect(readBuildInfoArgument(["electron"])).toEqual({ kind: "release" });
    expect(readBuildInfoArgument([`${buildInfoArgument}{oops`])).toEqual({
      kind: "release",
    });
  });
});
