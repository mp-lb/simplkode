import { AppRpcs } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { HttpRouter } from "effect/http";
import * as Layer from "effect/Layer";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import { RpcServer } from "effect/rpc";
import { rpcSocket } from "../rpcSocket.ts";
import { appHandlers } from "./appHandlers.ts";
import { makeDrafts } from "./makeDrafts.ts";
import { makeAppSettings } from "./makeAppSettings.ts";
import { makePinnedTags } from "./makePinnedTags.ts";
import { makeRepos } from "./repos/makeRepos.ts";
import { makeSessionImports } from "./makeSessionImports.ts";
import { makeSessionLabels } from "./makeSessionLabels.ts";
import { makeEngine } from "../sessions/engine/makeEngine.ts";
import { makeUploads } from "../sessions/makeUploads.ts";
import { makeOrganizerSessions } from "./organizer/makeOrganizerSessions.ts";
import { makeOrganizerStore } from "./organizer/makeOrganizerStore.ts";
import { runOrganizer } from "./organizer/runOrganizer.ts";
import * as ServerRuntimeStartup from "../serverRuntimeStartup.ts";

/**
 * `GET /app`: the desktop app's own calls over a WebSocket, signed in like
 * `/sessions`. They sit beside the sessions interface, not inside it.
 */
export const appRoute = Layer.unwrap(
  Effect.gen(function* () {
    const labels = yield* makeSessionLabels;
    const imports = yield* makeSessionImports;
    const drafts = yield* makeDrafts;
    const repos = yield* makeRepos;
    const settings = yield* makeAppSettings;
    const pinnedTags = yield* makePinnedTags;
    // The organizer labels and tags new sessions in the background, through
    // the sessions interface's own calls.
    const startup = yield* ServerRuntimeStartup.ServerRuntimeStartup;
    yield* Effect.forkScoped(
      Effect.andThen(
        startup.awaitCommandReady,
        runOrganizer({
          sessions: makeOrganizerSessions({
            engine: yield* makeEngine,
            uploads: yield* makeUploads,
          }),
          store: yield* makeOrganizerStore,
          labels,
          settings,
          pinnedTags,
          imports,
        }),
      ).pipe(Effect.catchCause(Effect.logError)),
    );
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const handlers = AppRpcs.toLayer(
      Effect.succeed(
        appHandlers({
          labels,
          imports,
          drafts,
          repos,
          settings,
          pinnedTags,
          spawner,
        }),
      ),
    );

    return HttpRouter.add(
      "GET",
      "/app",
      rpcSocket("App", (protocol) =>
        RpcServer.make(AppRpcs, { disableTracing: true }).pipe(
          Effect.provideService(RpcServer.Protocol, protocol),
          Effect.provide(handlers),
        ),
      ),
    );
  }),
);
