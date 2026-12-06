import { AppRpcs } from "@mp-lb/simplcode-app";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import type * as FileSystem from "effect/FileSystem";
import { HttpRouter } from "effect/http";
import * as Layer from "effect/Layer";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import { RpcServer } from "effect/rpc";
import { rpcSocket } from "../rpcSocket.ts";
import { appHandlers } from "./appHandlers.ts";
import * as AppStores from "./AppStores.ts";
import { makeEngine } from "../sessions/engine/makeEngine.ts";
import { makeUploads } from "../sessions/makeUploads.ts";
import { makeOrganizerSessions } from "./organizer/makeOrganizerSessions.ts";
import { makeWorktreeCleanup } from "./cleanup/makeWorktreeCleanup.ts";
import { makeJobRunner } from "./jobs/makeJobRunner.ts";
import { makeJobs } from "./jobs/makeJobs.ts";
import { performJobTask } from "./jobs/performJobTask.ts";
import { ServerConfig } from "../config.ts";
import { deleteSession } from "../sessions/calls/deleteSession.ts";
import type { IntegrationServices } from "./integrations/integrationDrivers.ts";
import { makePrompts } from "./integrations/makePrompts.ts";
import { ServerSecretStore } from "../auth/ServerSecretStore.ts";
import { makeQuickChatAnswers } from "./quickChats/makeQuickChatAnswers.ts";
import { makeQuickChatProviders } from "./quickChats/makeQuickChatProviders.ts";
import { makeQuickChats } from "./quickChats/makeQuickChats.ts";

/**
 * `GET /app`: the desktop app's own calls over a WebSocket, signed in like
 * `/sessions`. They sit beside the sessions interface, not inside it.
 */
export const appRoute = Layer.unwrap(
  Effect.gen(function* () {
    const { labels, imports, drafts, repos, settings, pinnedTags } =
      yield* AppStores.AppStores;
    const engine = yield* makeEngine;
    const sessions = { engine, uploads: yield* makeUploads };
    // Background jobs: archived sessions' worktree cleanups, and deleting
    // archived chats through the sessions interface's own call.
    const services = yield* Effect.context<
      ServerConfig | FileSystem.FileSystem
    >();
    const jobs = yield* makeJobs;
    const runner = yield* makeJobRunner({
      jobs,
      perform: performJobTask({
        labels,
        drafts,
        repos,
        settings,
        deleteSession: (id) =>
          deleteSession(sessions, { id }).pipe(Effect.provide(services)),
      }),
    });
    const cleanup = makeWorktreeCleanup({ labels, jobs, runner });
    // The organizer picks new chats' labels, tags and repos as they're
    // written, asking a model through the sessions interface's own calls.
    const organizer = makeOrganizerSessions(sessions);
    // The integration center installs and connects agents, asking the
    // engine how they stand.
    const integrations = {
      engine,
      prompts: makePrompts(),
      services: yield* Effect.context<IntegrationServices>(),
    };
    // Quick chats: questions to a model with the user's own key, kept
    // apart from agents.
    const quickChatStore = yield* makeQuickChats(
      Context.get(services, ServerConfig).dataDir,
    );
    const quickChatProviders = yield* makeQuickChatProviders(
      yield* ServerSecretStore,
    );
    const quickChats = {
      chats: quickChatStore,
      providers: quickChatProviders,
      answers: yield* makeQuickChatAnswers({
        chats: quickChatStore,
        providers: quickChatProviders,
      }),
    };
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
          cleanup,
          jobs,
          runner,
          config: Context.get(services, ServerConfig),
          spawner,
          organizer,
          integrations,
          quickChats,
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
