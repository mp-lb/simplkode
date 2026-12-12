// simplkode dev tool (not from T3 Code).
import { ProviderId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { FleetScenario } from "../FleetScenario.ts";
import { startPhone } from "../startPhone.ts";
import { until } from "../until.ts";

// A provider a throwaway server has no key for: the chat starts, and its
// turn fails at once, without running anything.
const model = { provider: ProviderId.make("openrouter"), model: "fleet-test" };

export const retriedStartMakesOneChat: FleetScenario = {
  name: "retriedStartMakesOneChat",
  stage: 2,
  description:
    "The phone's connection drops just after a new chat leaves it: the client tries again with the same id, and there's one chat",
  run: ({ computer, relay, account, check }) =>
    Effect.gen(function* () {
      const link = yield* Effect.promise(relay.link);
      const { phone, sessions } = yield* startPhone({
        link,
        account,
        computer: computer.id,
      });
      yield* until(() => phone.online());
      const title = `Fleet start ${Date.now()}`;
      link.failAfter({ direction: "toRelay", kind: "sealed", fault: "cut" });
      const started = yield* sessions
        .start({ prompt: { text: "Hello", attachments: [] }, model, title })
        .pipe(Effect.result);
      yield* check(
        "the start ends with a chat",
        started._tag === "Success",
        started,
      );
      const listed = yield* sessions
        .list()
        .pipe(Stream.runHead, Effect.retry({ times: 20 }));
      const matching =
        listed._tag === "Some"
          ? listed.value.filter((session) => session.title === title)
          : [];
      yield* check("exactly one chat", matching.length === 1, matching.length);
    }),
};
