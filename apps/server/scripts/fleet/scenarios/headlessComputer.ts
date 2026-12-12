// simplkode dev tool (not from T3 Code).
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type { FleetScenario } from "../FleetScenario.ts";
import { notesOf } from "../notesOf.ts";
import { startHeadless } from "../startHeadless.ts";
import { startPhone } from "../startPhone.ts";
import { writeNotes } from "../writeNotes.ts";

export const headlessComputer: FleetScenario = {
  name: "headlessComputer",
  stage: 9,
  description: "A computer started with simplkode up joins and takes chats",
  run: ({ computer, relay, account, check }) =>
    Effect.gen(function* () {
      const headless = yield* startHeadless({
        link: yield* Effect.promise(relay.link),
        account,
      });
      yield* check(
        "it says it's signed in",
        headless.output().includes("Signed in as"),
        headless.output(),
      );

      // Its id, from what the first computer's window sees of the fleet.
      const found = yield* Effect.gen(function* () {
        for (;;) {
          const online = (yield* computer.fleet).computers.find(
            (one) => one.state.status === "online",
          );
          if (online) return online.id;
          yield* Effect.sleep("200 millis");
        }
      }).pipe(Effect.timeoutOption("20 seconds"));
      const id = Option.getOrUndefined(found);
      yield* check("the other computer sees it online", id !== undefined);
      if (!id) return;

      const { app } = yield* startPhone({
        link: yield* Effect.promise(relay.link),
        account,
        computer: id,
      });
      const chat = "fleet-headless" as SessionId;
      yield* check(
        "a phone changes a chat on it",
        (yield* writeNotes(app, chat, "headless")) === "done" &&
          (yield* notesOf(app, chat)) === "headless",
      );
    }),
};
