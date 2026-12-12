// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { recoversAfter } from "./recoversAfter.ts";

export const computerLinkCut: FleetScenario = {
  name: "computerLinkCut",
  description: "The computer's connection drops; the phone works again",
  run: recoversAfter("fleet-computer-cut", ({ computerLink }) =>
    Effect.sync(computerLink.cut),
  ),
};
