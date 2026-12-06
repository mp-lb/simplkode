import type { Run, TurnItem } from "@mp-lb/simplcode-contracts";
import { describe, expect, it } from "vitest";
import { conversationBefore } from "./conversationBefore.ts";

const run = (id: string, ordinal: number, status: Run["status"] = "completed") =>
  ({ id, ordinal, status }) as Pick<Run, "id" | "ordinal" | "status">;

const item = (fields: Record<string, unknown>) => fields as unknown as TurnItem;

describe("conversationBefore", () => {
  it("gives earlier runs' messages, leaving out rolled back runs and failed or empty answers", () => {
    const runs = [run("r1", 1), run("r2", 2, "rolled_back"), run("r3", 3), run("r4", 4)];
    const history = [
      item({ runId: "r1", type: "user_message", text: "Hi" }),
      item({ runId: "r1", type: "assistant_message", status: "completed", text: "Hello!" }),
      item({ runId: "r2", type: "user_message", text: "Forget this" }),
      item({ runId: "r3", type: "user_message", text: "Again" }),
      item({ runId: "r3", type: "assistant_message", status: "failed", text: "Half" }),
      item({ runId: "r3", type: "assistant_message", status: "completed", text: " " }),
      item({ runId: "r3", type: "reasoning", text: "thinking" }),
      item({ runId: "r4", type: "user_message", text: "Now" }),
      item({ runId: null, type: "user_message", text: "Orphan" }),
    ];
    expect(conversationBefore(runs, { ordinal: 4 }, history)).toEqual([
      { role: "user", text: "Hi" },
      { role: "assistant", text: "Hello!" },
      { role: "user", text: "Again" },
    ]);
  });
});
