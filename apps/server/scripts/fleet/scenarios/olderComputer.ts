// simplkode dev tool (not from T3 Code).
import {
  API_VERSION,
  MIN_API_VERSION,
  type ServerDescriptor,
} from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { startFakeComputer } from "../startFakeComputer.ts";
import { startPhone } from "../startPhone.ts";
import { until } from "../until.ts";

export const olderComputer: FleetScenario = {
  name: "olderComputer",
  stage: 8,
  description:
    "Computers on other API versions: one whose range overlaps is usable, ones that don't say which side to update",
  run: ({ computer, relay, account, check }) =>
    Effect.gen(function* () {
      const fake = (id: string, descriptor: ServerDescriptor) =>
        Effect.gen(function* () {
          const link = yield* Effect.promise(relay.link);
          yield* startFakeComputer({ link, account, id, descriptor });
        });
      yield* fake("newer-overlapping", {
        apiVersion: API_VERSION + 1,
        minApiVersion: API_VERSION,
        capabilities: ["later"],
        appVersion: "9.0.0",
      });
      yield* fake("too-old", {
        apiVersion: MIN_API_VERSION - 1,
        appVersion: "0.0.1",
      });
      yield* fake("too-new", {
        apiVersion: API_VERSION + 2,
        minApiVersion: API_VERSION + 1,
        appVersion: "10.0.0",
      });
      const link = yield* Effect.promise(relay.link);
      const { phone } = yield* startPhone({
        link,
        account,
        computer: computer.id,
      });
      const seen = () =>
        Object.fromEntries(
          (phone.joined.drive?.computers() ?? []).map((one) => [
            one.id,
            one.state.status === "needsUpdate"
              ? `needsUpdate:${one.state.update}`
              : one.state.status,
          ]),
        );
      const expected = {
        [computer.id]: "online",
        "newer-overlapping": "online",
        "too-old": "needsUpdate:computer",
        "too-new": "needsUpdate:thisDevice",
      };
      yield* check(
        "each computer is usable or says which side to update",
        yield* until(() =>
          Object.entries(expected).every(([id, state]) => seen()[id] === state),
        ),
        seen(),
      );
      const newer = phone.joined.drive
        ?.computers()
        .find((one) => one.id === "newer-overlapping");
      yield* check(
        "the device knows what the newer one runs",
        newer?.version?.appVersion === "9.0.0" &&
          newer.version.capabilities.includes("later"),
        newer?.version,
      );
    }),
};
