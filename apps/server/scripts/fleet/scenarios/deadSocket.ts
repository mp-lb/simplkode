// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { recoversAfter } from "./recoversAfter.ts";

export const deadSocket: FleetScenario = {
  name: "deadSocket",
  description:
    "The phone's socket goes quiet without closing for five seconds (a tunnel, a suspended phone)",
  run: recoversAfter("fleet-dead-socket", (_, phone) =>
    Effect.gen(function* () {
      phone.link.hold();
      yield* Effect.sleep("5 seconds");
      phone.link.release();
    }),
  ),
};
