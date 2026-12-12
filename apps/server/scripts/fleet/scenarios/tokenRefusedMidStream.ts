// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { FleetScenario } from "../FleetScenario.ts";
import { startPhone } from "../startPhone.ts";
import { until } from "../until.ts";

export const tokenRefusedMidStream: FleetScenario = {
  name: "tokenRefusedMidStream",
  description:
    "The account's token is refused while a chat streams: computers go offline, nothing is removed",
  run: ({ computer, relay, account, check }) =>
    Effect.gen(function* () {
      const link = yield* Effect.promise(relay.link);
      const { phone, app } = yield* startPhone({
        link,
        account,
        computer: computer.id,
      });
      yield* check("online first", yield* until(() => phone.online()));
      // A stream open on the computer, as a chat's feed would be.
      let ended = false;
      yield* app
        .labels()
        .pipe(
          Stream.runDrain,
          Effect.ensuring(Effect.sync(() => (ended = true))),
          Effect.ignore,
          Effect.forkScoped,
        );

      relay.refuseTokens(true);
      link.cut();
      yield* check(
        "the phone's relay link is refused",
        yield* until(() => phone.joined.status() === "unauthorized"),
        phone.joined.status(),
      );
      yield* check(
        "the computer shows offline, not removed",
        yield* until(() => phone.state()?.status === "offline"),
        phone.joined.drive?.computers(),
      );
      // While the computer can't be reached, the stream waits for it to come
      // back rather than failing (and the phone says why).
      yield* Effect.sleep("2 seconds");
      yield* check("the stream waits rather than failing", !ended);
    }),
};
