import {
  type DeviceKeys,
  newDeviceKeys,
  validDeviceKeys,
} from "@mp-lb/simplkode-remote-protocol";
import * as Effect from "effect/Effect";
import type { ServerSecretStore } from "../auth/ServerSecretStore.ts";
import { secretJson } from "./secretJson.ts";

/** This computer in the fleet: its id, made once, and its keys. */
export interface DeviceIdentity {
  readonly id: string;
  readonly keys: DeviceKeys;
}

const isIdentity = (value: unknown): value is DeviceIdentity => {
  const identity = value as Partial<DeviceIdentity> | null;
  return (
    typeof identity?.id === "string" &&
    identity.id.length > 0 &&
    typeof identity.keys?.secret === "string" &&
    typeof identity.keys.key === "string" &&
    validDeviceKeys(identity.keys)
  );
};

/**
 * This computer's fleet identity (`fleet-device` in the secrets folder),
 * made the first time. `renew` makes new keys under a new id, for after
 * it's signed out: the fleet sees it as a new device.
 */
export const deviceIdentity = (secrets: ServerSecretStore["Service"]) => {
  const stored = secretJson(secrets, "fleet-device", isIdentity);
  const renew = Effect.gen(function* () {
    const identity: DeviceIdentity = {
      id: crypto.randomUUID(),
      keys: newDeviceKeys(),
    };
    yield* stored.write(identity);
    return identity;
  });
  return {
    get: Effect.flatMap(stored.read, (identity) =>
      identity ? Effect.succeed(identity) : renew,
    ),
    renew,
  };
};
