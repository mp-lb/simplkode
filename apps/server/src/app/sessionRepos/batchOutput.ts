import * as Stream from "effect/Stream";
import type { CommandEvent } from "../../commands/CommandEvent.ts";

// Output is sent at most this often, so a chatty command doesn't flood the socket.
const BATCH_WINDOW = "100 millis";
const BATCH_SIZE = 512;

/** Joins output that follows on from output into one event. */
const joinOutput = (events: ReadonlyArray<CommandEvent>) =>
  events.reduce<Array<CommandEvent>>((joined, event) => {
    const last = joined.at(-1);
    if (last?._tag === "output" && event._tag === "output")
      joined[joined.length - 1] = { _tag: "output", text: last.text + event.text };
    else joined.push(event);
    return joined;
  }, []);

/** Gathers a command's output into fewer, bigger events, keeping their order. */
export const batchOutput = <E, R>(events: Stream.Stream<CommandEvent, E, R>) =>
  events.pipe(
    Stream.groupedWithin(BATCH_SIZE, BATCH_WINDOW),
    Stream.flatMap((group) => Stream.fromIterable(joinOutput(group))),
  );
