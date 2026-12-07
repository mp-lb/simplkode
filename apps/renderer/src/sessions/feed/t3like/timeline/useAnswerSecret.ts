import type { SecretRequestAnswerInput } from "@mp-lb/simplkode-contracts"
import {
  RequestId,
  type SecretAnswer,
  SessionError,
  type SessionId,
} from "@mp-lb/simplkode-sessions"
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import { useSessionsConnection } from "../../../../server/useSessionsConnection"

const toSecretAnswer = (
  answer: SecretRequestAnswerInput["answer"]
): SecretAnswer => {
  if (answer.type === "decline") return { type: "decline" }

  return "secret" in answer
    ? { type: "save", value: answer.secret }
    : { type: "save", values: answer.values }
}

/**
 * Answers the session's secret request cards through `answerSecret`. Resolves
 * to a message for the user, or null once it worked. Unlike other calls it
 * never logs a failure: the request it carried holds the secret.
 */
export function useAnswerSecret(id: SessionId) {
  const connection = useSessionsConnection()

  return async (input: SecretRequestAnswerInput): Promise<string | null> => {
    if (!connection) return "Not connected."

    const exit = await Effect.runPromiseExit(
      connection.client.answerSecret({
        id,
        requestId: RequestId.make(input.turnItemId),
        answer: toSecretAnswer(input.answer),
      })
    )

    if (Exit.isSuccess(exit)) return null

    const error = Cause.squash(exit.cause)

    return error instanceof SessionError
      ? error.message
      : "Could not answer the request. Try again."
  }
}
