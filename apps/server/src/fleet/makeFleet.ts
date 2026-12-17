import {
  AccountRejectedError,
  type AccountTokens,
  createTokenRefresher,
} from "@mp-lb/maplab-accounts";
import {
  type AppClient,
  CloudSettings,
  type FleetState,
  makeAppClient,
} from "@mp-lb/simplkode-app";
import {
  type ServedDevices,
  serveDevices,
  simplkodeAdapter,
} from "@mp-lb/simplkode-remote-bridge";
import {
  computerWebSocket,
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
import * as Exit from "effect/Exit";
import * as Schema from "effect/Schema";
import * as Scope from "effect/Scope";
import * as SubscriptionRef from "effect/SubscriptionRef";
import { hostname } from "node:os";
import { ServerSecretStore } from "../auth/ServerSecretStore.ts";
import { SessionStore } from "../auth/SessionStore.ts";
import { accountTokens } from "./accountTokens.ts";
import { deviceIdentity } from "./deviceIdentity.ts";
import type { Fleet } from "./Fleet.ts";
import type { FleetAddresses } from "./fleetAddresses.ts";
import {
  type FleetMemory,
  fleetMemory,
  type RemovedDevice,
} from "./fleetMemory.ts";
import { type SignInFlow, signInFlow } from "./signInFlow.ts";

/** A call to another computer's app, made over the fleet. */
type PeerCall = (client: AppClient) => Effect.Effect<unknown, unknown>;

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
    let signingIn: SignInFlow | null = null;
    let signInUrl: string | null = null;
    let error: string | null = null;
    let joined: JoinedFleet<DrivenComputers, ServedDevices> | null = null;
    const refresh = createTokenRefresher(addresses.account);

    // What it has seen of the fleet, and the removed devices.
    const memoryStore = fleetMemory(secrets);
    let memory: FleetMemory = (yield* memoryStore.read) ?? {
      seen: [],
      removed: [],
      baselined: false,
    };
    const keepMemory = (next: FleetMemory) => {
      memory = next;
      void run(memoryStore.write(next).pipe(Effect.orDie));
    };
    const isRemoved = (device: { readonly id: string; readonly key: string }) =>
      memory.removed.some(
        (removed) => removed.id === device.id && removed.key === device.key,
      );

    // Remembers each device the relay lists. Those already there when this
    // computer first joined are known; any later one is announced.
    const remember = () => {
      const listed = joined?.devices() ?? [];
      if (listed.length === 0) return;
      const fresh = listed.filter(
        (device) =>
          device.id !== identity.id &&
          !memory.seen.some(
            (seen) => seen.id === device.id && seen.key === device.key,
          ),
      );
      if (fresh.length === 0 && memory.baselined) return;
      keepMemory({
        ...memory,
        baselined: true,
        seen: [
          ...memory.seen,
          ...fresh.map((device) => ({
            id: device.id,
            name: device.name,
            key: device.key,
            serves: device.serves,
            firstSeen: Date.now(),
            acknowledged: !memory.baselined,
          })),
        ],
      });
    };

    const accountId = () => (addresses.testToken ? "test" : tokens?.user.id);
    const snapshot = (): FleetState => ({
      account: {
        user: addresses.testToken
          ? { id: "test", email: null, name: "Test account" }
          : tokens && {
              id: tokens.user.id,
              email: tokens.user.email,
              name: tokens.user.name,
            },
        signingIn: signingIn !== null,
        signInUrl,
        error,
      },
      self: { id: identity.id, name },
      relay: joined ? joined.status() : "off",
      lastSettingsSync:
        memory.cloud?.account === accountId()
          ? memory.cloud?.syncedAt
          : undefined,
      computers: joined?.drive?.computers() ?? [],
      devices: (joined?.devices() ?? [])
        .filter(
          (device) =>
            !device.serves && device.id !== identity.id && !isRemoved(device),
        )
        .map(({ id, name, online, lastSeen }) => ({
          id,
          name,
          online,
          lastSeen,
        })),
      newDevices: memory.seen
        .filter((seen) => !seen.acknowledged && !isRemoved(seen))
        .map(({ id, name, serves, firstSeen }) => ({
          id,
          name,
          serves,
          firstSeen,
        })),
      phoneUrl: addresses.phoneUrl,
    });

    const state = yield* SubscriptionRef.make(snapshot());
    // Computers it was online with, to pass the removed list to each that
    // comes online.
    const online = new Set<string>();
    const changed = () => {
      remember();
      for (const computer of joined?.drive?.computers() ?? []) {
        const now = computer.state.status === "online";
        if (now && !online.has(computer.id)) {
          online.add(computer.id);
          reach(computer.id, passRemoved);
        } else if (!now && online.delete(computer.id)) closePeer(computer.id);
      }
      Effect.runSync(SubscriptionRef.set(state, snapshot()));
    };

    // The other computers' app calls, over the fleet, while each is online:
    // a computer that comes back gets a fresh client.
    const peers = new Map<
      string,
      { readonly client: AppClient; readonly scope: Scope.Closeable }
    >();
    const peer = (id: string) => {
      const drive = joined?.drive;
      if (!drive) return null;
      const known = peers.get(id);
      if (known) return known.client;
      const scope = Effect.runSync(Scope.make());
      const client = Effect.runSync(
        makeAppClient(Effect.succeed("remote:/app"), {
          webSocket: computerWebSocket(drive, id),
        }).pipe(Scope.provide(scope)),
      );
      peers.set(id, { client, scope });
      return client;
    };
    const closePeer = (id: string) => {
      const known = peers.get(id);
      if (!known) return;
      peers.delete(id);
      void Effect.runFork(Scope.close(known.scope, Exit.void));
    };
    const closePeers = () => {
      for (const id of [...peers.keys()]) closePeer(id);
    };

    // Makes a call to another computer's app, in the background (the client
    // retries it while it's lost on the way); it's made again when that
    // computer next comes online.
    const reach = (id: string, call: PeerCall) => {
      const client = peer(id);
      if (!client) return;
      void run(
        call(client).pipe(
          Effect.timeout("30 seconds"),
          Effect.catchCause((cause) =>
            Effect.logWarning(`A call to computer ${id} failed`, cause),
          ),
        ),
      );
    };

    // Passes the removed list on, so a removal reaches every computer.
    const passRemoved: PeerCall = (client) =>
      memory.removed.length === 0
        ? Effect.void
        : client.forgetDevices({ devices: memory.removed });

    let generation = 0;

    // Refuses these devices from now on: ends their connections here, and
    // stops reaching them.
    const forget = (devices: ReadonlyArray<RemovedDevice>) => {
      const added = devices.filter(
        (device) => device.id !== identity.id && !isRemoved(device),
      );
      if (added.length === 0) return false;
      keepMemory({ ...memory, removed: [...memory.removed, ...added] });
      for (const device of added) joined?.serve?.refuse(device.id);
      joined?.drive?.recheck();
      changed();
      return true;
    };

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
      closePeers();
      online.clear();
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
              allowed: (device) => !isRemoved(device),
              onChange: changed,
            }),
          serve: (send: FleetSend) =>
            serveDevices({
              self: id,
              keys,
              adapter,
              send,
              allowed: (device) => !isRemoved(device),
            }),
          onStatus: changed,
        });
      }
      changed();
    };

    const signOut = Effect.gen(function* () {
      generation++;
      signingIn?.cancel();
      yield* keepTokens(null);
      joined?.close();
      joined = null;
      closePeers();
      online.clear();
      keepMemory({ seen: [], removed: [], baselined: false });
      // Signing in again is a new device to the fleet.
      identity = yield* identities.renew.pipe(Effect.orDie);
      sync();
    });

    const signIn = (openBrowser: boolean) =>
      Effect.gen(function* () {
        if (signingIn) return;
        const flow = signInFlow({ config: addresses.account });
        signingIn = flow;
        error = null;
        changed();
        const result = yield* Effect.tryPromise(async () => {
          signInUrl = await flow.url;
          changed();
          await run(
            Effect.logInfo(`Sign in to MAP Lab: ${signInUrl}`).pipe(
              Effect.andThen(openBrowser ? openUrl(signInUrl) : Effect.void),
              Effect.ignore,
            ),
          );
          return await flow.tokens;
        }).pipe(Effect.result);
        if (signingIn !== flow) return;
        signingIn = null;
        signInUrl = null;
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
        closePeers();
      }),
    );

    return {
      changes: SubscriptionRef.changes(state),
      signIn,
      cloudSession: Effect.sync(() => {
        const account = accountId();
        if (!account) return null;
        const started = generation;
        const active = () => started === generation && account === accountId();
        return {
          account,
          active,
          enabled: memory.cloud?.account === account,
          exchange: (data: CloudSettings) =>
            Effect.tryPromise({
              try: async (signal) => {
                const url = new URL("/v1/settings", addresses.relayUrl);
                url.protocol = url.protocol === "ws:" ? "http:" : "https:";
                const token = await relayToken();
                if (!active()) throw new Error("Account changed");
                const response = await fetch(url, {
                  method: "POST",
                  redirect: "error",
                  signal,
                  headers: {
                    authorization: "Bearer " + token,
                    "content-type": "application/json",
                  },
                  body: JSON.stringify(data),
                });
                if (!response.ok) throw new Error("Sync unavailable");
                return Schema.decodeUnknownSync(CloudSettings)(
                  await response.json(),
                );
              },
              catch: () => new Error("Unable to sync settings"),
            }),
          complete: Effect.sync(() => {
            if (!active()) return;
            keepMemory({ ...memory, cloud: { account, syncedAt: Date.now() } });
            changed();
          }),
        };
      }),
      stopSettingsSync: Effect.sync(() => {
        generation++;
        const { cloud: _cloud, ...rest } = memory;
        keepMemory(rest);
        changed();
      }),
      finishSignIn: (address: string) =>
        Effect.sync(() => signingIn?.finish(address) ?? false),
      signOut,
      retry: (id: string) =>
        Effect.sync(() => {
          const computer = joined?.drive
            ?.computers()
            .find((one) => one.id === id);
          if (computer && computer.state.status !== "online")
            joined?.drive?.retry();
        }),
      removeDevice: (id: string) =>
        Effect.sync(() => {
          const device =
            joined?.devices().find((one) => one.id === id) ??
            memory.seen.find((one) => one.id === id);
          if (!device || !forget([{ id, key: device.key }])) return;
          for (const computer of online) reach(computer, passRemoved);
        }),
      acknowledgeNewDevices: Effect.sync(() => {
        if (memory.seen.every((seen) => seen.acknowledged)) return;
        keepMemory({
          ...memory,
          seen: memory.seen.map((seen) => ({ ...seen, acknowledged: true })),
        });
        changed();
      }),
      forgetDevices: (devices: ReadonlyArray<RemovedDevice>) =>
        Effect.sync(() => {
          forget(devices);
        }),
      open: (id, path, handlers) => {
        const drive = joined?.drive;
        const computer = drive?.computers().find((one) => one.id === id);
        if (!drive || computer?.state.status !== "online") return null;
        return drive.open(id, path, handlers);
      },
    } satisfies Fleet["Service"];
  });
