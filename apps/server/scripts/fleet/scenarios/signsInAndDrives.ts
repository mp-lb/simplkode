// simplkode dev tool (not from T3 Code).
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { FleetScenario } from "../FleetScenario.ts";
import { notesOf } from "../notesOf.ts";
import { startPhone } from "../startPhone.ts";
import { until } from "../until.ts";
import { writeNotes } from "../writeNotes.ts";

export const signsInAndDrives: FleetScenario = {
  name: "signsInAndDrives",
  description:
    "A phone signed in to the account reaches the computer encrypted, with no pairing, lists chats and changes one",
  run: ({ computer, relay, account, check }) =>
    Effect.gen(function* () {
      const { phone, sessions, app } = yield* startPhone({
        link: yield* Effect.promise(relay.link),
        account,
        computer: computer.id,
      });
      yield* check(
        "connects encrypted",
        yield* until(() => phone.online()),
        phone.state(),
      );
      const listed = yield* sessions.list().pipe(Stream.runHead);
      yield* check("lists chats", listed._tag === "Some", listed);
      const id = "fleet-signs-in" as SessionId;
      const ended = yield* writeNotes(app, id, "From the phone");
      yield* check("a change lands", ended === "done", ended);
      yield* check(
        "the computer has it",
        (yield* notesOf(app, id)) === "From the phone",
      );
    }),
};
