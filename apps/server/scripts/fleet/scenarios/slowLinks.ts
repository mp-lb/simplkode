// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { recoversAfter } from "./recoversAfter.ts";

export const slowLinks: FleetScenario = {
  name: "slowLinks",
  description: "Both links add 300 ms each way (a bad mobile network)",
  run: recoversAfter("fleet-slow", ({ computerLink }, phone) =>
    Effect.sync(() => {
      computerLink.delay(300);
      phone.link.delay(300);
    }),
  ),
};
