// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { recoversAfter } from "./recoversAfter.ts";

export const serverRestart: FleetScenario = {
  name: "serverRestart",
  description: "The computer's server restarts (an update or a crash)",
  run: recoversAfter("fleet-server-restart", ({ computer }) =>
    Effect.promise(computer.restartServer),
  ),
};
