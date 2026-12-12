// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { startDeviceLink } from "../startDeviceLink.ts";
import { until } from "../until.ts";

export const secondComputerJoins: FleetScenario = {
  name: "secondComputerJoins",
  stage: 3,
  description:
    "A second computer on the account doesn't replace the first: both stay connected",
  run: ({ computer, relay, account, check }) =>
    Effect.gen(function* () {
      const device = (id: string, serves: boolean) =>
        Effect.gen(function* () {
          const link = yield* Effect.promise(relay.link);
          return yield* startDeviceLink({ link, account, id, serves });
        });
      const laptop = yield* device("laptop", true);
      yield* until(() => laptop.link.status() === "connected");
      const desktop = yield* device("desktop", true);
      const phone = yield* device("phone", false);
      const all = [computer.id, "desktop", "laptop", "phone"].toSorted();
      yield* check(
        "the phone sees both computers",
        yield* until(() => phone.online().join() === all.join()),
        phone.online(),
      );
      yield* Effect.sleep("500 millis");
      yield* check(
        "neither computer was replaced",
        laptop.link.status() === "connected" &&
          desktop.link.status() === "connected",
        [laptop.link.status(), desktop.link.status()],
      );
    }),
};
