import * as Effect from "effect/Effect";
import { HttpServer } from "effect/http";
import * as Layer from "effect/Layer";
import * as NetAddress from "effect/net/NetAddress";
import packageJson from "../../package.json" with { type: "json" };
import { Fleet } from "./Fleet.ts";
import { fleetAddresses } from "./fleetAddresses.ts";
import { makeFleet } from "./makeFleet.ts";

/** The fleet, for as long as the server runs; it reaches this server on its own port. */
export const layer = Layer.effect(
  Fleet,
  Effect.gen(function* () {
    const { address } = yield* HttpServer.HttpServer;
    const port = NetAddress.isInetAddress(address) ? address.port : 0;
    return yield* makeFleet({
      addresses: fleetAddresses(process.env),
      httpBaseUrl: `http://127.0.0.1:${port}`,
      appVersion: packageJson.version,
    });
  }),
);
