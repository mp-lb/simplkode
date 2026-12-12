import {
  type RequestId,
  type SecretAnswer,
  SessionError,
  type SessionId,
} from "@mp-lb/simplkode-sessions";
import {
  ThreadId,
  TurnItemId,
  type SecretRequestAnswerInput,
} from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import type { SessionsDeps } from "../SessionsDeps.ts";

const toAnswer = (answer: SecretAnswer): SecretRequestAnswerInput["answer"] => {
  if (answer.type === "decline") return { type: "decline" };
  return "value" in answer
    ? { type: "save", secret: answer.value }
    : { type: "save", values: answer.values };
};

/**
 * Answers or declines a secret request card. The values go only to the secret
 * store; errors carry the engine's own messages, which never include them.
 * A repeat of the client's command finds the card answered, which is the
 * outcome it asked for, so it succeeds.
 */
export const answerSecret = (
  deps: SessionsDeps,
  input: {
    readonly commandId?: string | undefined;
    readonly id: SessionId;
    readonly requestId: RequestId;
    readonly answer: SecretAnswer;
  },
) =>
  deps.engine
    .answerSecret({
      threadId: ThreadId.make(input.id),
      turnItemId: TurnItemId.make(input.requestId),
      answer: toAnswer(input.answer),
    })
    .pipe(
      Effect.catchIf(
        (error) =>
          input.commandId !== undefined && error.reason === "already_answered",
        () => Effect.void,
      ),
      Effect.mapError(
        (error) =>
          new SessionError({
            reason: error.reason === "not_found" ? "not_found" : "rejected",
            message: error.message,
          }),
      ),
    );
