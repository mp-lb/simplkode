// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { startPhone } from "../startPhone.ts";
import { until } from "../until.ts";

export const otherAccount: FleetScenario = {
  name: "otherAccount",
  description:
    "A phone signed in to another account never sees or reaches the computer",
  run: ({ computer, relay, check }) =>
    Effect.gen(function* () {
      const { phone } = yield* startPhone({
        link: yield* Effect.promise(relay.link),
        account: "someone-else",
        computer: computer.id,
      });
      yield* until(() => phone.joined.status() === "connected");
      yield* Effect.sleep("2 seconds");
      yield* check(
        "sees no computer",
        phone.joined.drive?.computers().length === 0,
        phone.joined.drive?.computers(),
      );
      const fleet = yield* computer.fleet;
      yield* check(
        "the computer sees no device",
        fleet?.devices.length === 0 && fleet.computers.length === 0,
        fleet,
      );
    }),
};
