import * as Effect from "effect/Effect"
import * as Fiber from "effect/Fiber"
import * as Stream from "effect/Stream"
import type { FollowedStream } from "./FollowedStream"
import { toCallOutcome } from "./toCallOutcome"

/** Follows a sessions or app stream, passing on each item, until it ends or is cancelled. */
export function followStream<A>(
  stream: Stream.Stream<A, unknown>,
  onItem: (item: A) => void
): FollowedStream {
  const fiber = Effect.runFork(
    stream.pipe(Stream.runForEach((item) => Effect.sync(() => onItem(item))))
  )

  return {
    cancel: () => void Effect.runFork(Fiber.interrupt(fiber)),
    done: Effect.runPromise(Fiber.await(fiber)).then(toCallOutcome),
  }
}
