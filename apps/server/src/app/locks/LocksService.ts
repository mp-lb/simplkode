import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as ThreadManagementService from "../../engine/threads/ThreadManagementService.ts";
import { makeLockHandover } from "./makeLockHandover.ts";
import { makeLocks, type Locks } from "./makeLocks.ts";
import { makeLockStore } from "./makeLockStore.ts";

/** One live set of locks, shared by `/app` (the user's view) and `/mcp` (agents' `lock` tool). */
export class LocksService extends Context.Service<LocksService, Locks>()(
  "simplkode/app/Locks",
) {}

export const layer = Layer.effect(
  LocksService,
  Effect.gen(function* () {
    const store = yield* makeLockStore;
    const threads = yield* ThreadManagementService.ThreadManagementService;
    return LocksService.of(makeLocks(store, makeLockHandover(threads)));
  }),
);
