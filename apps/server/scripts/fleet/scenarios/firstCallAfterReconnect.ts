// simplkode dev tool (not from T3 Code).
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { notesOf } from "../notesOf.ts";
import { startPhone } from "../startPhone.ts";
import { writeNotes } from "../writeNotes.ts";

export const firstCallAfterReconnect: FleetScenario = {
  name: "firstCallAfterReconnect",
  description:
    "A call made as the link comes back waits for the computer instead of failing (one retry owner per computer)",
  run: ({ computer, relay, account, check }) =>
    Effect.gen(function* () {
      const link = yield* Effect.promise(relay.link);
      const { app } = yield* startPhone({
        link,
        account,
        computer: computer.id,
      });
      const id = "fleet-first-call" as SessionId;
      yield* check(
        "works before",
        (yield* writeNotes(app, id, "before")) === "done",
      );
      link.cut();
      // At once, while the link is still coming back: one try, no retries.
      const ended = yield* writeNotes(app, id, "after", 20_000);
      yield* check("the first call works", ended === "done", ended);
      yield* check(
        "the computer has it",
        (yield* notesOf(app, id)) === "after",
      );
    }),
};
