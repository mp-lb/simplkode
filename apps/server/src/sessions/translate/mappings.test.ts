import { RuntimeRequestId } from "@mp-lb/simplkode-contracts";
import { ProviderId } from "@mp-lb/simplkode-sessions";
import * as DateTime from "effect/DateTime";
import { describe, expect, it } from "vite-plus/test";

import { accessToRuntimeMode } from "./accessToRuntimeMode.ts";
import { toInstanceId, toProviderId } from "./providerIds.ts";
import { runtimeModeToAccess } from "./runtimeModeToAccess.ts";
import { toApprovalOptions } from "./toApprovalOptions.ts";
import { toSessionStatus } from "./toSessionStatus.ts";
import { toToolStatus } from "./toToolStatus.ts";
import { waitsOnUser } from "./waitsOnUser.ts";

describe("sessions mappings", () => {
  it("maps every access level to a runtime mode and back", () => {
    for (const access of ["ask", "edits", "auto", "full"] as const)
      expect(runtimeModeToAccess(accessToRuntimeMode(access))).toBe(access);
  });

  it("renames Claude's instance and keeps other ids", () => {
    expect(toProviderId("claudeAgent")).toBe("claude");
    expect(toProviderId("opencode")).toBe("opencode");
    expect(toInstanceId(ProviderId.make("claude"))).toBe("claudeAgent");
    expect(toInstanceId(ProviderId.make("opencode"))).toBe("opencode");
  });

  it("offers default answers when the agent lists none", () => {
    expect(
      toApprovalOptions(undefined).map((option) => option.decision),
    ).toEqual(["deny", "allow_session", "allow"]);
  });

  it("keeps the agent's own answers, dropping ones without a counterpart", () => {
    expect(
      toApprovalOptions([
        { decision: "accept", label: "Yes" },
        { decision: "cancel", label: "Cancel" },
        { decision: "acceptAlways", label: "Always", warning: "Careful" },
      ]),
    ).toEqual([
      { decision: "allow", label: "Yes", warning: null },
      { decision: "allow_always", label: "Always", warning: "Careful" },
    ]);
  });

  it("derives session and tool statuses", () => {
    expect(toSessionStatus("running", false, false)).toBe("running");
    expect(toSessionStatus("completed", false, false)).toBe("idle");
    expect(toSessionStatus("running", true, false)).toBe("waiting");
    expect(toSessionStatus("failed", false, false)).toBe("failed");
    expect(toSessionStatus("idle", false, false)).toBe("idle");
    expect(toSessionStatus("completed", false, true)).toBe("background");
    expect(toSessionStatus("running", false, true)).toBe("running");
    expect(toSessionStatus("completed", true, true)).toBe("waiting");
    expect(toSessionStatus("failed", false, true)).toBe("failed");
    expect(toToolStatus("completed")).toBe("done");
    expect(toToolStatus("interrupted")).toBe("failed");
    expect(toToolStatus("running")).toBe("running");
  });

  it("waits on the user only for requests that hold the agent", () => {
    const request = (blocking: boolean | undefined) => ({
      id: RuntimeRequestId.make("request"),
      kind: "user_input" as const,
      createdAt: DateTime.makeUnsafe("2026-12-12T21:00:20.363Z"),
      ...(blocking === undefined ? {} : { blocking }),
    });
    expect(waitsOnUser(null)).toBe(false);
    expect(waitsOnUser(request(true))).toBe(true);
    // From a server that doesn't say: it blocks.
    expect(waitsOnUser(request(undefined))).toBe(true);
    // A question that outlived its agent across a restart: later runs work past it.
    expect(waitsOnUser(request(false))).toBe(false);
    expect(waitsOnUser({ ...request(true), kind: "auth_refresh" })).toBe(false);
  });
});
