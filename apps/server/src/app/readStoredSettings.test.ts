import { describe, expect, it } from "vitest";
import { readStoredSettings } from "./readStoredSettings.ts";

const defaults = {
  reposFolder: "~/Work",
  worktreesFolder: "/data/worktrees",
  organizerInstructions: "Use short labels.",
  integrations: { git: true, zapper: false },
};

describe("readStoredSettings", () => {
  it("fills in settings saved before they existed", () => {
    expect(
      readStoredSettings(JSON.stringify({ reposFolder: "~/Code" }), defaults),
    ).toEqual({ ...defaults, reposFolder: "~/Code" });
    expect(
      readStoredSettings(JSON.stringify({ integrations: {} }), defaults),
    ).toEqual(defaults);
  });

  it("falls back to the defaults when unreadable", () => {
    expect(readStoredSettings("{oops", defaults)).toEqual(defaults);
    expect(
      readStoredSettings(JSON.stringify({ reposFolder: null }), defaults),
    ).toEqual(defaults);
    expect(readStoredSettings(undefined, defaults)).toEqual(defaults);
  });
});
