import * as OS from "node:os";
import type { ModelSelection } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import * as ServerSettings from "../../serverSettings.ts";
import * as TextGeneration from "../../textGeneration/TextGeneration.ts";

/**
 * Asks a model a one-off question whose answer is JSON, outside any thread,
 * from a temporary folder. Without a model, it uses the text generation
 * model from the engine's settings.
 */
export const generateJson = (input: {
  readonly prompt: string;
  readonly jsonSchema: Record<string, unknown>;
  readonly modelSelection?: ModelSelection | undefined;
}) =>
  Effect.gen(function* () {
    const textGeneration = yield* TextGeneration.TextGeneration;
    const modelSelection =
      input.modelSelection ??
      (yield* (yield* ServerSettings.ServerSettingsService).getSettings)
        .textGenerationModelSelection;
    return yield* textGeneration.generateJson({
      cwd: OS.tmpdir(),
      prompt: input.prompt,
      jsonSchema: input.jsonSchema,
      modelSelection,
    });
  });
