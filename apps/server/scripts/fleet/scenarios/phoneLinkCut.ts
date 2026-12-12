// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { recoversAfter } from "./recoversAfter.ts";

export const phoneLinkCut: FleetScenario = {
  name: "phoneLinkCut",
  description: "The phone's connection drops; it reconnects and works",
  run: recoversAfter("fleet-phone-cut", (_, phone) =>
    Effect.sync(phone.link.cut),
  ),
};
