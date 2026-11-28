import * as DateTime from "effect/DateTime";
import { describe, expect, it } from "vite-plus/test";

import { queuedRunsInDeliveryOrder } from "./QueuedRunOrder.ts";

const at = (time: string) => DateTime.makeUnsafe(`2026-01-01T${time}Z`);

describe("queued run delivery order", () => {
  it("delivers queued messages in manual queue order", () => {
    const projection = {
      messages: [{ id: "message:old" }, { id: "message:moved" }, { id: "message:running" }],
      runs: [
        {
          id: "run:old",
          ordinal: 3,
          queuePosition: 2,
          requestedAt: at("10:00:00"),
          status: "queued",
          userMessageId: "message:old",
        },
        {
          id: "run:moved",
          ordinal: 4,
          queuePosition: 1,
          requestedAt: at("10:02:00"),
          status: "queued",
          userMessageId: "message:moved",
        },
        {
          id: "run:running",
          ordinal: 2,
          queuePosition: null,
          requestedAt: at("09:59:00"),
          status: "running",
          userMessageId: "message:running",
        },
      ],
    } as never;

    expect(queuedRunsInDeliveryOrder(projection).map((run) => run.id)).toEqual([
      "run:moved",
      "run:old",
    ]);
  });
});
