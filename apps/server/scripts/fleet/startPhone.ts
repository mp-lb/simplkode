// simplkode dev tool (not from T3 Code).
import { makeAppClient } from "@mp-lb/simplkode-app";
import {
  connectSecurePhone,
  remoteWebSocketConstructor,
  type SecurePhone,
  type StoredPairing,
} from "@mp-lb/simplkode-remote-protocol";
import { makeSessionsClient } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { FaultyLink } from "./faultyLink.ts";
import { FLEET_PIN } from "./startComputer.ts";

/**
 * A phone signed in to `account` on `link`, which pairs with `pin` when it's
 * asked for one, and the window's own sessions and app clients over it, as
 * the phone page makes them. Lives as long as the scope.
 */
export const startPhone = (input: {
  readonly link: FaultyLink;
  readonly account: string;
  readonly pin?: string;
}) =>
  Effect.gen(function* () {
    let stored: StoredPairing | null = null;
    const phone: SecurePhone = yield* Effect.acquireRelease(
      Effect.sync(() =>
        connectSecurePhone({
          relayUrl: input.link.url,
          token: async () => `token-${input.account}`,
          pairing: { read: () => stored, write: (next) => (stored = next) },
          deviceName: "Fleet phone",
          onChange: () => {
            const security = phone?.security();
            if (security?.step === "needsPin" && security.problem === null)
              phone.pair(input.pin ?? FLEET_PIN);
          },
        }),
      ),
      (connected) => Effect.sync(() => connected.close()),
    );

    // As the phone page does: clients wait up to eight seconds for a
    // secure connection before their socket fails and they retry.
    const webSocket = remoteWebSocketConstructor(
      phone.streams,
      () =>
        new Promise<boolean>((resolve) => {
          const started = Date.now();
          const check = () => {
            if (phone.security().step === "secure") return resolve(true);
            if (Date.now() - started > 8_000) return resolve(false);
            setTimeout(check, 50);
          };
          check();
        }),
    );

    const sessions = yield* makeSessionsClient(
      Effect.succeed("remote:/sessions"),
      { webSocket },
    );
    const app = yield* makeAppClient(Effect.succeed("remote:/app"), {
      webSocket,
    });

    return { phone, sessions, app, pairing: () => stored };
  });

export type Phone = Effect.Success<ReturnType<typeof startPhone>>;
