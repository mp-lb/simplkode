// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { startDeviceLink } from "../startDeviceLink.ts";
import { until } from "../until.ts";

export const relayForgetsDevices: FleetScenario = {
  name: "relayForgetsDevices",
  stage: 3,
  description:
    "The relay restarts and forgets the device list; every device comes back on its own",
  run: ({ computer, relay, account, check }) =>
    Effect.gen(function* () {
      const device = (id: string, serves: boolean) =>
        Effect.gen(function* () {
          const link = yield* Effect.promise(relay.link);
          return yield* startDeviceLink({ link, account, id, serves });
        });
      const laptop = yield* device("laptop", true);
      const desktop = yield* device("desktop", true);
      const phone = yield* device("phone", false);
      const all = [computer.id, "desktop", "laptop", "phone"].toSorted().join();
      yield* until(() => phone.online().join() === all);
      yield* Effect.promise(() => relay.restart(1_000));
      yield* check(
        "every device is back",
        yield* until(
          () =>
            [laptop, desktop, phone].every(
              (one) => one.online().join() === all,
            ),
          20_000,
        ),
        phone.online(),
      );
    }),
};
