import { describe, expect, it } from "vitest";
import { appFolderNames } from "./appFolderNames";

describe("appFolderNames", () => {
  it("names a release's folders", () => {
    expect(appFolderNames({ kind: "release" })).toEqual({
      current: "simplkode",
      legacy: "Simplcode",
    });
  });

  it("names the default dev build's folders", () => {
    expect(appFolderNames({ kind: "dev", instance: "default" })).toEqual({
      current: "simplkode dev",
      legacy: "Simplcode Dev",
    });
  });

  it("names another Zap instance's folders", () => {
    expect(appFolderNames({ kind: "dev", instance: "Agent Tabs" })).toEqual({
      current: "simplkode dev (Agent Tabs)",
      legacy: "Simplcode Dev (Agent Tabs)",
    });
  });
});
