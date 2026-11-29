import type { ThreadId } from "@mp-lb/simplcode-contracts";
import * as KeyedLock from "@mp-lb/simplcode-shared/KeyedLock";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export class ThreadCommandExecutor extends Context.Service<
  ThreadCommandExecutor,
  KeyedLock.KeyedLock<ThreadId>
>()("t3/orchestration-v2/ThreadCommandExecutor") {}

export const make = Effect.gen(function* () {
  return ThreadCommandExecutor.of(yield* KeyedLock.make<ThreadId>());
});

export const layer = Layer.effect(ThreadCommandExecutor, make);
