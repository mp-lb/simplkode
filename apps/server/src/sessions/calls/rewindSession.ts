import type { SessionId } from "@mp-lb/simplkode-sessions";
import {
  CheckpointId,
  CheckpointScopeId,
  ThreadId,
} from "@mp-lb/simplkode-contracts";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";
import { commandIdFor } from "../commandIdFor.ts";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { dispatch } from "./dispatch.ts";
import { rewindProgress, rewindWitness } from "./rewindProgress.ts";

/** How long the provider gets to rewind its own conversation. */
const rewindTimeout = Duration.minutes(2);

/**
 * Rewinds a session's conversation to a checkpoint, as T3 Code's "Edit from
 * here" does: the turns after it are discarded, and files stay as they are.
 * Answers once the provider has rewound, so the client can put the message
 * back in the composer.
 */
export const rewindSession = (
  deps: SessionsDeps,
  input: {
    readonly commandId?: string | undefined;
    readonly id: SessionId;
    readonly checkpointId: string;
    readonly scopeId: string;
  },
) =>
  Effect.gen(function* () {
    const threadId = ThreadId.make(input.id);
    const commandId = commandIdFor(input.commandId);
    const read = deps.engine
      .readThread(threadId)
      .pipe(Effect.mapError(rejected));
    const { projection, sequence } = yield* read;
    const checkpoint = projection.checkpoints.find(
      (candidate) => candidate.id === input.checkpointId,
    );
    const witness =
      checkpoint === undefined
        ? undefined
        : rewindWitness(
            projection,
            checkpoint.appRunOrdinal ?? checkpoint.ordinalWithinScope,
          );
    if (witness === undefined)
      return yield* Effect.fail(
        rejected("The chat has changed. Pick a message to edit again."),
      );

    yield* dispatch(deps, {
      type: "checkpoint.rollback",
      commandId,
      threadId,
      scopeId: CheckpointScopeId.make(input.scopeId),
      checkpointId: CheckpointId.make(input.checkpointId),
      restoreFiles: false,
    });

    const outcome = yield* Stream.make(undefined).pipe(
      Stream.concat(
        deps.engine.threadChanges(threadId, sequence).pipe(Stream.orDie),
      ),
      Stream.mapEffect(() => read),
      Stream.map(({ projection }) =>
        rewindProgress(projection, commandId, witness.id),
      ),
      Stream.filter((progress) => progress._tag !== "pending"),
      Stream.runHead,
      Effect.timeoutOption(rewindTimeout),
      Effect.map(Option.flatten),
    );
    if (Option.isNone(outcome))
      return yield* Effect.fail(rejected("The chat didn't rewind in time."));
    if (outcome.value._tag === "failed")
      return yield* Effect.fail(rejected(outcome.value.message));
  });
