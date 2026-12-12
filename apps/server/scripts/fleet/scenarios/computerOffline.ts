// simplkode dev tool (not from T3 Code).
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import type { FleetScenario } from "../FleetScenario.ts";
import { notesOf } from "../notesOf.ts";
import { startPhone } from "../startPhone.ts";
import { until } from "../until.ts";
import { writeNotes } from "../writeNotes.ts";

export const computerOffline: FleetScenario = {
  name: "computerOffline",
  description:
    "A change made while the computer is offline never hangs, and the computer is usable once it's back",
  run: ({ relay, computerLink, account, check }) =>
    Effect.gen(function* () {
      const { phone, app } = yield* startPhone({
        link: yield* Effect.promise(relay.link),
        account,
      });
      const id = "fleet-offline" as SessionId;
      yield* writeNotes(app, id, "before");
      computerLink.offline();
      const writing = yield* writeNotes(app, id, "while offline").pipe(
        Effect.forkChild,
      );
      yield* Effect.sleep("3 seconds");
      computerLink.online();
      const ended = yield* Fiber.join(writing);
      yield* check("the change ends", ended !== "hung", ended);
      yield* check(
        "secure again",
        yield* until(() => phone.security().step === "secure", 30_000),
      );
      const notes = yield* notesOf(app, id);
      yield* check(
        "the computer has the change, or the phone was told it failed",
        ended === "done" ? notes === "while offline" : notes === "before",
        { ended, notes },
      );
    }),
};
