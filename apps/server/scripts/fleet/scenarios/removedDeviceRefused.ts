// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { startPhone } from "../startPhone.ts";
import { until } from "../until.ts";

export const removedDeviceRefused: FleetScenario = {
  name: "removedDeviceRefused",
  stage: 7,
  description:
    "A removed device is cut off and refused, even after the relay restarts",
  run: ({ computer, relay, account, addComputer, check }) =>
    Effect.gen(function* () {
      const other = yield* addComputer;
      const link = yield* Effect.promise(relay.link);
      const { phone } = yield* startPhone({
        link,
        account,
        computer: computer.id,
      });
      const states = () =>
        [computer.id, other.id].map(
          (id) =>
            phone.joined.drive?.computers().find((one) => one.id === id)?.state
              .status ?? "unknown",
        );
      yield* check(
        "the phone reaches both computers",
        yield* until(() => states().every((state) => state === "online")),
        states(),
      );

      const app = yield* computer.appClient();
      yield* app.removeDevice({ id: phone.id });
      const refused = () => states().every((state) => state === "notAllowed");
      yield* check(
        "both computers refuse it",
        yield* until(refused, 20_000),
        states(),
      );
      const listed = (yield* computer.fleet).devices.map((one) => one.id);
      yield* check(
        "the window no longer lists it",
        !listed.includes(phone.id),
        listed,
      );

      yield* Effect.promise(() => relay.restart(1_000));
      yield* until(() => phone.joined.status() !== "connected", 5_000);
      yield* check(
        "still refused after the relay restarts",
        (yield* until(() => phone.joined.status() === "connected", 20_000)) &&
          (yield* until(refused, 20_000)),
        states(),
      );
    }),
};
