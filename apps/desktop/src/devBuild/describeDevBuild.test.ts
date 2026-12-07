import { describe, expect, it } from "vitest";
import { describeDevBuild } from "./describeDevBuild";

describe("describeDevBuild", () => {
  it("names the default instance", () => {
    expect(
      describeDevBuild({ kind: "dev", instance: "default", branch: "main" }),
    ).toEqual({
      name: "simplkode dev",
      title: "simplkode dev · main",
      appId: "simplkode-dev",
    });
  });

  it("names other instances and omits a missing branch", () => {
    expect(
      describeDevBuild({ kind: "dev", instance: "Agent Tabs", branch: null }),
    ).toEqual({
      name: "simplkode dev (Agent Tabs)",
      title: "simplkode dev (Agent Tabs)",
      appId: "simplkode-dev-agent-tabs",
    });
  });
});
