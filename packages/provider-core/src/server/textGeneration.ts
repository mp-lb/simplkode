import type {
  ChatAttachment,
  ModelSelection,
  TextGenerationError,
} from "@mp-lb/simplcode-contracts";
import type * as Effect from "effect/Effect";

export interface ThreadTitleGenerationInput {
  cwd: string;
  message: string;
  previousTitle?: string | undefined;
  attachments?: ReadonlyArray<ChatAttachment> | undefined;
  instructions?: string | undefined;
  modelSelection: ModelSelection;
}

export interface ThreadTitleGenerationResult {
  title: string;
  needsRefinement?: boolean | undefined;
}

/** A one-off question whose answer is JSON, outside any thread. */
export interface JsonGenerationInput {
  cwd: string;
  /** The whole prompt; it should describe the JSON it wants, as not every model is sent `jsonSchema`. */
  prompt: string;
  /** A JSON Schema for the answer, for models that can be held to one. */
  jsonSchema: Record<string, unknown>;
  modelSelection: ModelSelection;
}

export interface ProviderTextGeneration {
  readonly generateThreadTitle: (
    input: ThreadTitleGenerationInput,
  ) => Effect.Effect<ThreadTitleGenerationResult, TextGenerationError>;
  readonly generateJson: (
    input: JsonGenerationInput,
  ) => Effect.Effect<unknown, TextGenerationError>;
}
