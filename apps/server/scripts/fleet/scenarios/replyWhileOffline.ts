// simplkode dev tool (not from T3 Code).
import { ProviderId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Stream from "effect/Stream";
import type { FleetScenario } from "../FleetScenario.ts";
import { startPhone } from "../startPhone.ts";
import { until } from "../until.ts";

const model = { provider: ProviderId.make("openrouter"), model: "fleet-test" };

export const replyWhileOffline: FleetScenario = {
  name: "replyWhileOffline",
  description:
    "A reply sent while the computer is offline waits for it, and is sent once when it's back",
  run: ({ computer, computerLink, relay, account, check }) =>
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

      computerLink.offline();
      yield* until(() => !phone.online());
      const reply = { text: "Sent while offline", attachments: [] };
      const sending = yield* sessions
        .send({ id, prompt: reply })
        .pipe(Effect.result, Effect.forkChild);
      yield* Effect.sleep("3 seconds");
      computerLink.online();
      const sent = yield* Fiber.join(sending);
      yield* check(
        "it's sent once the computer is back",
        sent._tag === "Success",
        sent,
      );

      const transcript = yield* sessions
        .watch({ id })
        .pipe(Stream.runHead, Effect.retry({ times: 20 }));
      const snapshot =
        transcript._tag === "Some" && transcript.value.type === "snapshot"
          ? transcript.value.transcript
          : null;
      const shown =
        snapshot === null
          ? -1
          : snapshot.entries.filter(
              (entry) => entry.type === "user" && entry.text === reply.text,
            ).length +
            snapshot.queue.filter((queued) => queued.text === reply.text)
              .length;
      yield* check("it shows once", shown === 1, shown);
    }),
};
