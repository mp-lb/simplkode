// simplkode dev tool (not from T3 Code).
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { notesOf } from "../notesOf.ts";
import { startPhone } from "../startPhone.ts";
import { until } from "../until.ts";
import { writeNotes } from "../writeNotes.ts";

export const dropAfterSending: FleetScenario = {
  name: "dropAfterSending",
  description:
    "The phone's connection drops just after a change leaves it: the call ends, and the outcome matches the computer",
  run: ({ computer, relay, account, check }) =>
    Effect.gen(function* () {
      const link = yield* Effect.promise(relay.link);
      const { phone, app } = yield* startPhone({
        link,
        account,
        computer: computer.id,
      });
      const id = "fleet-drop-after" as SessionId;
      yield* writeNotes(app, id, "before");
      // The next encrypted message out is the call; drop right after it.
      link.failAfter({ direction: "toRelay", kind: "sealed", fault: "cut" });
      const ended = yield* writeNotes(app, id, "during");
      yield* check("the call ends", ended !== "hung", ended);
      yield* until(() => phone.online(), 30_000);
      const notes = yield* notesOf(app, id);
      yield* check(
        "a call that says done really landed",
        ended !== "done" || notes === "during",
        { ended, notes },
      );
    }),
};
