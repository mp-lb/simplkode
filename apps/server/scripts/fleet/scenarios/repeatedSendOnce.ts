// simplkode dev tool (not from T3 Code).
import { CommandId, ProviderId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { FleetScenario } from "../FleetScenario.ts";
import { startPhone } from "../startPhone.ts";
import { until } from "../until.ts";

const model = { provider: ProviderId.make("openrouter"), model: "fleet-test" };

export const repeatedSendOnce: FleetScenario = {
  name: "repeatedSendOnce",
  stage: 2,
  description:
    "The same reply sent twice with one command id (a retry after a lost answer) shows once",
  run: ({ computer, relay, account, check }) =>
    Effect.gen(function* () {
      const { phone, sessions } = yield* startPhone({
        link: yield* Effect.promise(relay.link),
        account,
        computer: computer.id,
      });
      yield* until(() => phone.online());
      const id = yield* sessions.start({
        prompt: { text: "First", attachments: [] },
        model,
      });
      const commandId = CommandId.make(`fleet-send-${Date.now()}`);
      const reply = { text: "Only once", attachments: [] };
      yield* sessions
        .send({ id, prompt: reply, commandId })
        .pipe(Effect.ignore);
      yield* sessions
        .send({ id, prompt: reply, commandId })
        .pipe(Effect.ignore);
      const transcript = yield* sessions
        .watch({ id })
        .pipe(Stream.runHead, Effect.retry({ times: 20 }));
      // The first chat's turn is still going, so the reply may be queued.
      const snapshot =
        transcript._tag === "Some" && transcript.value.type === "snapshot"
          ? transcript.value.transcript
          : null;
      const sent =
        snapshot === null
          ? -1
          : snapshot.entries.filter(
              (entry) => entry.type === "user" && entry.text === reply.text,
            ).length +
            snapshot.queue.filter((queued) => queued.text === reply.text)
              .length;
      yield* check("the reply shows once", sent === 1, sent);
    }),
};
