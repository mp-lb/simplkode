import * as Effect from "effect/Effect"
import * as Fiber from "effect/Fiber"
import * as Schedule from "effect/Schedule"
import * as Stream from "effect/Stream"
import { useEffect, useState } from "react"

/**
 * Follows a stream while mounted, folding its items into state. Each
 * (re)start of the stream begins again from `initial` unless `resetOnStart`
 * is false (for snapshot streams that replace the whole value); a failed
 * stream restarts after a second.
 */
export function useLiveStream<A, S>(
  stream: Stream.Stream<A, unknown> | null,
  initial: S,
  fold: (state: S, item: A) => S,
  options?: { readonly resetOnStart?: boolean }
): S {
  const [state, setState] = useState(initial)
  const resetOnStart = options?.resetOnStart ?? true

  useEffect(() => {
    if (!stream) return

    const started = resetOnStart
      ? stream.pipe(Stream.onStart(Effect.sync(() => setState(initial))))
      : stream

    const fiber = Effect.runFork(
      started.pipe(
        Stream.runForEach((item) =>
          Effect.sync(() => setState((current) => fold(current, item)))
        ),
        Effect.tapCause((cause) =>
          Effect.sync(() => console.warn("Live stream failed", cause))
        ),
        Effect.retry(Schedule.spaced("1 second"))
      )
    )

    return () => {
      Effect.runFork(Fiber.interrupt(fiber))
    }
    // `initial`, `fold` and `resetOnStart` are fixed for a given stream.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream])

  return state
}
