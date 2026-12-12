// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import type { Computer } from "../startComputer.ts";
import { startPhone } from "../startPhone.ts";

/** The devices `computer` announces as new, once it lists `id` (or 15 s). */
const announcedBy = (computer: Computer, id: string) =>
  Effect.gen(function* () {
    const started = Date.now();
    for (;;) {
      const ids = (yield* computer.fleet).newDevices.map((one) => one.id);
      if (ids.includes(id) || Date.now() - started > 15_000) return ids;
      yield* Effect.sleep("200 millis");
    }
  });

export const newDeviceAnnounced: FleetScenario = {
  name: "newDeviceAnnounced",
  stage: 7,
  description: "A new device signs in: every other device announces it",
  run: ({ computer, relay, account, addComputer, check }) =>
    Effect.gen(function* () {
      const other = yield* addComputer;
      const link = yield* Effect.promise(relay.link);
      const { phone } = yield* startPhone({
        link,
        account,
        computer: computer.id,
      });
      const first = yield* announcedBy(computer, phone.id);
      yield* check(
        "the first computer announces it",
        first.includes(phone.id),
        first,
      );
      const second = yield* announcedBy(other, phone.id);
      yield* check(
        "the second computer announces it",
        second.includes(phone.id),
        second,
      );
      yield* check(
        "a computer doesn't announce what was there when it joined",
        !second.includes(computer.id),
        second,
      );
      const app = yield* computer.appClient();
      yield* app.acknowledgeNewDevices();
      const after = (yield* computer.fleet).newDevices;
      yield* check("dismissing clears it", after.length === 0, after);
    }),
};
