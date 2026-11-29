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

export interface ProviderTextGeneration {
  readonly generateThreadTitle: (
    input: ThreadTitleGenerationInput,
  ) => Effect.Effect<ThreadTitleGenerationResult, TextGenerationError>;
}
