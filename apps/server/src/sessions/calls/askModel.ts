import { SessionError, type ModelChoice } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { toModelSelection } from "../translate/toModelSelection.ts";

/** Asks a model a one-off question, outside any session, and returns its JSON answer. */
export const askModel = (
  deps: SessionsDeps,
  input: {
    readonly prompt: string;
    readonly schema: Record<string, unknown>;
    readonly model?: ModelChoice | undefined;
  },
) =>
  Effect.gen(function* () {
    return yield* deps.engine
      .generateJson({
        prompt: input.prompt,
        jsonSchema: input.schema,
        modelSelection:
          input.model === undefined
            ? undefined
            : yield* toModelSelection(deps.engine.providers, input.model),
      })
      .pipe(
        Effect.mapError(
          (error) =>
            new SessionError({ reason: "unavailable", message: error.message }),
        ),
      );
  });
