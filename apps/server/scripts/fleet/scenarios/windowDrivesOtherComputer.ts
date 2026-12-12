// simplkode dev tool (not from T3 Code).
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { notesOf } from "../notesOf.ts";
import { writeNotes } from "../writeNotes.ts";

export const windowDrivesOtherComputer: FleetScenario = {
  name: "windowDrivesOtherComputer",
  description:
    "A computer's window reaches another computer through its own server, and changes a chat there",
  run: ({ computer, addComputer, check }) =>
    Effect.gen(function* () {
      const other = yield* addComputer;
      let online = false;
      for (let tries = 0; tries < 120 && !online; tries++) {
        const fleet = yield* computer.fleet;
        const found = fleet?.computers.find((one) => one.id === other.id);
        online = found?.state.status === "online";
        if (!online) yield* Effect.sleep("250 millis");
      }
      yield* check("sees the other computer online", online);
      const app = yield* computer.appClient(`/fleet/${other.id}/app`);
      const id = "fleet-window" as SessionId;
      yield* check(
        "a change lands",
        (yield* writeNotes(app, id, "from the window")) === "done",
      );
      const there = yield* other.appClient();
      yield* check(
        "the other computer has it",
        (yield* notesOf(there, id)) === "from the window",
      );
    }),
};
