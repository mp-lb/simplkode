import * as Effect from "effect/Effect"
import * as Schedule from "effect/Schedule"
import * as Stream from "effect/Stream"

/**
 * Passes on each item of a live stream, subscribing again a second after it
 * breaks. The server reports its own faults as defects, which a plain retry
 * lets through, leaving what's on screen frozen until the window reloads; so
 * defects count as failures here.
 */
export const keepFollowing = <A>(
  stream: Stream.Stream<A, unknown>,
  onItem: (item: A) => void
) =>
  stream.pipe(
    Stream.runForEach((item) => Effect.sync(() => onItem(item))),
    Effect.catchCause((cause) =>
      Effect.sync(() => console.warn("Live stream failed", cause)).pipe(
        Effect.andThen(Effect.fail(cause))
      )
    ),
    Effect.retry(Schedule.spaced("1 second"))
  )
