import { TextGenerationError } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import * as TextGenerationOperations from "@mp-lb/simplkode-provider-core/server/textGenerationOperations";

/**
 * Antigravity's text generation, which always refuses. simplkode uses
 * Antigravity only as a coding agent, the way an IDE does, never for one-off
 * model calls (titles, the organizer): Google doesn't allow a subscription to
 * be used as a cheap model API. The provider also reports it can't generate
 * text, so the engine never picks it as a fallback.
 */
export const noTextGeneration = TextGenerationOperations.fromRunner(
  "AntigravityTextGeneration",
  (request) =>
    Effect.fail(
      new TextGenerationError({
        operation: request.operation,
        detail: "simplkode uses Antigravity only as a coding agent, not for one-off model calls.",
      }),
    ),
);
