import { describe, expect, it } from "vite-plus/test";
import { toSessionActivity } from "./toSessionActivity.ts";

const command = { kind: "command", taskId: "ci", description: "Check CI" } as const;
const marked = { ...command, awaited: true } as const;
const login = {
  ...marked,
  taskId: "login",
  description: "Sign in",
  needsUserAction: true,
} as const;

describe("background waits", () => {
  it("shows only awaited commands, and clears the reason when they finish or are unmarked", () => {
    const server = { ...command, taskId: "server", description: "Dev server" };
    expect(toSessionActivity("completed", false, [server, marked])).toEqual({
      status: "background",
      waitReasons: ["Check CI"],
    });
    expect(toSessionActivity("completed", false, [server, command])).toEqual({ status: "idle" });
    expect(toSessionActivity("completed", false, [])).toEqual({ status: "idle" });
  });

  it("surfaces the task needing the user before other waits, only after the turn", () => {
    expect(toSessionActivity("completed", false, [marked, login])).toEqual({
      status: "waiting",
      waitReasons: ["Sign in"],
    });
    expect(toSessionActivity("running", false, [login])).toEqual({ status: "running" });
    expect(toSessionActivity("running", true, [login])).toEqual({ status: "waiting" });
    expect(toSessionActivity("failed", false, [login])).toEqual({ status: "failed" });
  });
});
