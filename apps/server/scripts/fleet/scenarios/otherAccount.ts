// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { startPhone } from "../startPhone.ts";

export const otherAccount: FleetScenario = {
  name: "otherAccount",
  description:
    "A phone signed in to another account never reaches the computer",
  run: ({ relay, check }) =>
    Effect.gen(function* () {
      const { phone } = yield* startPhone({
        link: yield* Effect.promise(relay.link),
        account: "someone-else",
      });
      yield* Effect.sleep("3 seconds");
      yield* check(
        "waits, alone",
        phone.status() === "waiting" && phone.security().step !== "secure",
        { status: phone.status(), security: phone.security() },
      );
    }),
};
