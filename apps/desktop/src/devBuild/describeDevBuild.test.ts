import { describe, expect, it } from "vitest";
import { describeDevBuild } from "./describeDevBuild";

describe("describeDevBuild", () => {
  it("names the default instance", () => {
    expect(
      describeDevBuild({ kind: "dev", instance: "default", branch: "main" }),
    ).toEqual({
      name: "Simplcode Dev",
      title: "Simplcode Dev · main",
      appId: "simplcode-dev",
    });
  });

  it("names other instances and omits a missing branch", () => {
    expect(
      describeDevBuild({ kind: "dev", instance: "Agent Tabs", branch: null }),
    ).toEqual({
      name: "Simplcode Dev (Agent Tabs)",
      title: "Simplcode Dev (Agent Tabs)",
      appId: "simplcode-dev-agent-tabs",
    });
  });
});
