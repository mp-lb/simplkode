import { TrimmedNonEmptyString } from "@mp-lb/simplkode-contracts";
import * as Schema from "effect/Schema";

const PROMPT_MAX_LENGTH = 120_000;

/** A draft's first message for its new chat. */
export const DraftPrompt = TrimmedNonEmptyString.check(
  Schema.isMaxLength(PROMPT_MAX_LENGTH),
).annotate({
  description:
    "The first message for the new chat. Write a self-contained brief; the new chat has no parent history.",
});
