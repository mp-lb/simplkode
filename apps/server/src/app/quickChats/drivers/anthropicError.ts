import Anthropic from "@anthropic-ai/sdk";
import { KeyRejected } from "./KeyRejected.ts";

/** Turns the Anthropic SDK's errors into the drivers' own. */
export function anthropicError(provider: string, error: unknown): unknown {
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  )
    return new KeyRejected(provider);

  if (error instanceof Anthropic.APIError)
    return new Error(`${provider}: ${error.message}`);

  return error;
}
