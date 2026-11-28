import { SessionError, type Prompt } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";

const PLAN_COMMAND = /^\/plan(?:\s|$)/i;

/**
 * Simplcode has no plan mode, but some harnesses (Antigravity, and possibly
 * Claude Code) enter one from a typed `/plan` command, so prompts can't use it.
 */
export const refusePlanCommand = (prompt: Prompt) =>
  PLAN_COMMAND.test(prompt.text.trimStart())
    ? Effect.fail(
        new SessionError({
          reason: "rejected",
          message:
            "Plan mode isn't available: agents carry out the task instead. Send the prompt without /plan.",
        }),
      )
    : Effect.void;
