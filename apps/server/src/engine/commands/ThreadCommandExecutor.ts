import type { ThreadId } from "@mp-lb/simplkode-contracts";
import * as KeyedLock from "@mp-lb/simplkode-shared/KeyedLock";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export class ThreadCommandExecutor extends Context.Service<
  ThreadCommandExecutor,
  KeyedLock.KeyedLock<ThreadId>
>()("simplkode/engine/ThreadCommandExecutor") {}

const make = Effect.gen(function* () {
  return ThreadCommandExecutor.of(yield* KeyedLock.make<ThreadId>());
});

export const layer = Layer.effect(ThreadCommandExecutor, make);
