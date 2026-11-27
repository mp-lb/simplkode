import * as Stream from "effect/Stream";

/**
 * Collapses bursts (such as streamed text) into one signal per 50 ms, so the
 * work each signal triggers runs at most 20 times a second.
 */
export const batchWithin = <A, E, R>(stream: Stream.Stream<A, E, R>) =>
  stream.pipe(Stream.groupedWithin(10_000, "50 millis"));
