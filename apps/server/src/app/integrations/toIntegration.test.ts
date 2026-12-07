import type { IntegrationDriver, ProviderState } from "@mp-lb/simplkode-integration-core";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { toIntegration } from "./toIntegration.ts";

const step = { platforms: ["linux", "macos"] as const, run: () => Effect.succeed("done") };

const driver: IntegrationDriver = {
  id: "claude",
  name: "Claude Code",
  kind: "agent",
  description: "An agent.",
  install: step,
  signIn: step,
  signOut: step,
};

const state = (overrides: Partial<ProviderState>): ProviderState => ({
  installed: false,
  version: null,
  signedIn: null,
  ready: false,
  message: null,
  ...overrides,
});

const actions = (s: ProviderState, platform: "linux" | "windows" = "linux", d = driver) =>
  toIntegration(d, s, platform).offers.map((offer) => offer.action);

describe("toIntegration", () => {
  it("offers installing first, and only installing, when it isn't installed", () => {
    expect(actions(state({}))).toEqual(["install"]);
  });

  it("offers signing in and testing once installed", () => {
    expect(actions(state({ installed: true }))).toEqual(["signIn", "test"]);
    expect(actions(state({ installed: true, signedIn: false }))).toEqual(["signIn", "test"]);
  });

  it("offers testing and signing out once signed in", () => {
    expect(actions(state({ installed: true, signedIn: true, ready: true }))).toEqual([
      "test",
      "signOut",
    ]);
  });

  it("leaves out steps the platform has no way to do, but always offers testing", () => {
    expect(actions(state({}), "windows")).toEqual([]);
    expect(actions(state({ installed: true }), "windows")).toEqual(["test"]);
  });

  it("leaves the engine's message out until it's installed", () => {
    const missing = state({ message: "Install it in provider settings." })
    expect(toIntegration(driver, missing, "linux").message).toBeNull()
    expect(
      toIntegration(driver, { ...missing, installed: true }, "linux").message,
    ).toBe("Install it in provider settings.")
  })

  it("uses a step's own label and rule", () => {
    const openCode: IntegrationDriver = {
      ...driver,
      signIn: { ...step, label: "Connect a model provider", offeredWhen: (s) => s.installed },
    };
    const integration = toIntegration(
      openCode,
      state({ installed: true, signedIn: true, ready: true }),
      "linux",
    );
    expect(integration.offers).toEqual([
      { action: "signIn", label: "Connect a model provider" },
      { action: "test", label: "Test" },
      { action: "signOut", label: "Sign out" },
    ]);
  });
});
