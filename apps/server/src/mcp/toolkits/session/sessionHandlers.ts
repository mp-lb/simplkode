import * as Effect from "effect/Effect";
import * as AppStores from "../../../app/AppStores.ts";
import * as ThreadManagementService from "../../../engine/threads/ThreadManagementService.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import { makeChatNames } from "./makeChatNames.ts";
import { readSession } from "./readSession.ts";
import { SessionToolkit } from "./SessionToolkit.ts";
import { updateSession } from "./updateSession.ts";

export const sessionHandlers = SessionToolkit.toLayer(
  Effect.gen(function* () {
    const { labels } = yield* AppStores.AppStores;
    const threads = yield* ThreadManagementService.ThreadManagementService;
    const deps = { labels, names: makeChatNames(threads) };
    return {
      read_session: () =>
        Effect.gen(function* () {
          const scope = yield* McpInvocationContext.McpInvocationContext;
          return yield* readSession(deps, scope);
        }),
      update_session: (input) =>
        Effect.gen(function* () {
          const scope = yield* McpInvocationContext.McpInvocationContext;
          return yield* updateSession(deps, scope, input);
        }),
    };
  }),
);
