import type { ProviderFailure } from "@mp-lb/simplkode-contracts";

/** How a reply ended. */
export type ReplyOutcome =
  | { readonly status: "completed" }
  | { readonly status: "interrupted" }
  | { readonly status: "failed"; readonly failure: ProviderFailure };
