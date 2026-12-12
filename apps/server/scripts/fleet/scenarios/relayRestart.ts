// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { recoversAfter } from "./recoversAfter.ts";

export const relayRestart: FleetScenario = {
  name: "relayRestart",
  description: "The relay restarts (a deploy), down for a second",
  run: recoversAfter("fleet-relay-restart", ({ relay }) =>
    Effect.promise(() => relay.restart(1_000)),
  ),
};
