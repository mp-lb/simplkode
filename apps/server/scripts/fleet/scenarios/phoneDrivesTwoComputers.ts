// simplkode dev tool (not from T3 Code).
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { notesOf } from "../notesOf.ts";
import { startPhone } from "../startPhone.ts";
import { writeNotes } from "../writeNotes.ts";

export const phoneDrivesTwoComputers: FleetScenario = {
  name: "phoneDrivesTwoComputers",
  description:
    "A phone reaches two computers on the account and changes a chat on each; neither sees the other's",
  run: ({ computer, relay, account, addComputer, check }) =>
    Effect.gen(function* () {
      const other = yield* addComputer;
      const link = yield* Effect.promise(relay.link);
      const first = yield* startPhone({ link, account, computer: computer.id });
      const second = yield* startPhone({ link, account, computer: other.id });
      const id = "fleet-two" as SessionId;
      yield* check(
        "changes on the first",
        (yield* writeNotes(first.app, id, "first")) === "done",
      );
      yield* check(
        "changes on the second",
        (yield* writeNotes(second.app, id, "second")) === "done",
      );
      const notes = [
        yield* notesOf(first.app, id),
        yield* notesOf(second.app, id),
      ];
      yield* check(
        "each computer has its own",
        notes[0] === "first" && notes[1] === "second",
        notes,
      );
    }),
};
