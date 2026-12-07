import type { SecretRequestAnswerInput } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import * as SecretRequests from "../../secrets/SecretRequests.ts";

/** Answers a secret request card; the engine records only that it was saved or declined. */
export const answerSecret = (input: SecretRequestAnswerInput) =>
  Effect.gen(function* () {
    const secretRequests = yield* SecretRequests.SecretRequests;
    yield* secretRequests.answer(input);
  });
