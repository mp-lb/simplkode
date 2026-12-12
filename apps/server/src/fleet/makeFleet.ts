import {
  AccountRejectedError,
  type AccountTokens,
  createTokenRefresher,
} from "@mp-lb/maplab-accounts";
import { signInWithLoopback } from "@mp-lb/maplab-accounts/node";
import type { FleetState } from "@mp-lb/simplkode-app";
import { simplkodeAdapter, serveDevices } from "@mp-lb/simplkode-remote-bridge";
import {
  type DrivenComputers,
  driveComputers,
  type FleetSend,
  type JoinedFleet,
  joinFleet,
} from "@mp-lb/simplkode-remote-protocol";
import {
  descriptorCheck,
  SERVER_DESCRIPTOR_PATH,
} from "@mp-lb/simplkode-sessions";
import { openUrl } from "@mp-lb/simplkode-system";
import * as Effect from "effect/Effect";
import * as SubscriptionRef from "effect/SubscriptionRef";
import { hostname } from "node:os";
import { ServerSecretStore } from "../auth/ServerSecretStore.ts";
import { SessionStore } from "../auth/SessionStore.ts";
import { accountTokens } from "./accountTokens.ts";
import { deviceIdentity } from "./deviceIdentity.ts";
import type { Fleet } from "./Fleet.ts";
import type { FleetAddresses } from "./fleetAddresses.ts";

/** The subject of the session the fleet's devices reach this server with. */
const FLEET_SUBJECT = "fleet";

/**
 * The fleet, run by this server: keeps the account's tokens and this
 * computer's identity in the secrets folder, and while signed in joins the
 * relay once, serving the account's devices (each stream reaches this
 * server, signed in as the fleet) and driving its other computers.
 */
export const makeFleet = (input: {
  readonly addresses: FleetAddresses;
  readonly httpBaseUrl: string;
  readonly appVersion: string;
}) =>
  Effect.gen(function* () {
    const secrets = yield* ServerSecretStore;
    const tokensStore = accountTokens(secrets);
    const identities = deviceIdentity(secrets);
    const sessions = yield* SessionStore;
    const services = yield* Effect.context<never>();
    const run = <A>(effect: Effect.Effect<A>) =>
      Effect.runPromiseWith(services)(effect);

    const { addresses } = input;
    const name = hostname();
    let identity = yield* identities.get;
    let tokens: AccountTokens | null = yield* tokensStore.read;
    let signingIn = false;
    let error: string | null = null;
    let joined: JoinedFleet<DrivenComputers> | null = null;
    const refresh = createTokenRefresher(addresses.account);

    const snapshot = (): FleetState => ({
      account: {
        user: addresses.testToken
          ? { id: "test", email: null, name: "Test account" }
          : tokens && {
              id: tokens.user.id,
              email: tokens.user.email,
              name: tokens.user.name,
            },
        signingIn,
        error,
      },
      self: { id: identity.id, name },
      relay: joined ? joined.status() : "off",
      computers: joined?.drive?.computers() ?? [],
      devices: (joined?.devices() ?? [])
        .filter((device) => !device.serves && device.id !== identity.id)
        .map(({ id, name, online, lastSeen }) => ({
          id,
          name,
          online,
          lastSeen,
        })),
      phoneUrl: addresses.phoneUrl,
    });

    const state = yield* SubscriptionRef.make(snapshot());
    const changed = () =>
      Effect.runSync(SubscriptionRef.set(state, snapshot()));

    const keepTokens = (next: AccountTokens | null) =>
      Effect.gen(function* () {
        tokens = next;
        yield* tokensStore.write(next).pipe(Effect.orDie);
      });

    // A current relay token; a refused refresh signs out.
    const relayToken = async () => {
      if (addresses.testToken) return addresses.testToken;
      const current = tokens;
      if (!current) throw new Error("Not signed in");
      try {
        const next = await refresh(current);
        if (next !== current) await run(keepTokens(next));
        return next.accessToken;
      } catch (failure) {
        if (failure instanceof AccountRejectedError) await run(signOut);
        throw failure;
      }
    };

    // The devices' streams reach this server signed in as the fleet: one
    // session, shared until it's nearly expired (each new one revokes the
    // one before, so two are never issued at once).
    let session: Promise<{ token: string; expiresAt: number }> | null = null;
    const issue = () =>
      run(
        sessions.issue({ subject: FLEET_SUBJECT }).pipe(
          Effect.map((issued) => ({
            token: issued.token,
            expiresAt: issued.expiresAt.epochMilliseconds,
          })),
          Effect.orDie,
        ),
      );
    const bearerToken = async () => {
      const current = await (session ??= issue());
      if (current.expiresAt - Date.now() > 60_000) return current.token;
      if (session === null || (await session) === current) session = issue();
      return (await session).token;
    };
    const adapter = simplkodeAdapter({
      httpBaseUrl: input.httpBaseUrl,
      bearerToken,
      appVersion: input.appVersion,
    });

    // Joins exactly while signed in.
    const sync = () => {
      const signedIn = tokens !== null || addresses.testToken !== null;
      if (signedIn === (joined !== null)) return changed();
      joined?.close();
      joined = null;
      if (signedIn) {
        const { id, keys } = identity;
        joined = joinFleet({
          relayUrl: addresses.relayUrl,
          token: relayToken,
          device: { id, name },
          keys,
          drive: (send: FleetSend) =>
            driveComputers({
              self: id,
              keys,
              send,
              descriptorPath: SERVER_DESCRIPTOR_PATH,
              checkVersion: descriptorCheck,
              onChange: changed,
            }),
          serve: (send: FleetSend) =>
            serveDevices({ self: id, keys, adapter, send }),
          onStatus: changed,
        });
      }
      changed();
    };

    const signOut = Effect.gen(function* () {
      yield* keepTokens(null);
      joined?.close();
      joined = null;
      // Signing in again is a new device to the fleet.
      identity = yield* identities.renew.pipe(Effect.orDie);
      sync();
    });

    const signIn = Effect.gen(function* () {
      if (signingIn) return;
      signingIn = true;
      error = null;
      changed();
      const result = yield* Effect.tryPromise(() =>
        signInWithLoopback({
          config: addresses.account,
          appName: "simplkode",
          openUrl: (url) =>
            run(
              Effect.logInfo(`Sign in to MAP Lab: ${url}`).pipe(
                Effect.andThen(openUrl(url)),
                Effect.ignore,
              ),
            ),
        }),
      ).pipe(Effect.result);
      signingIn = false;
      if (result._tag === "Success") yield* keepTokens(result.success);
      else
        error =
          result.failure.cause instanceof Error
            ? result.failure.cause.message
            : String(result.failure.cause);
      sync();
    });

    sync();
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => {
        joined?.close();
        joined = null;
      }),
    );

    return {
      changes: SubscriptionRef.changes(state),
      signIn,
      signOut,
      retry: (id: string) =>
        Effect.sync(() => {
          const computer = joined?.drive
            ?.computers()
            .find((one) => one.id === id);
          if (computer && computer.state.status !== "online")
            joined?.drive?.retry();
        }),
      open: (id, path, handlers) => {
        const drive = joined?.drive;
        const computer = drive?.computers().find((one) => one.id === id);
        if (!drive || computer?.state.status !== "online") return null;
        return drive.open(id, path, handlers);
      },
    } satisfies Fleet["Service"];
  });
