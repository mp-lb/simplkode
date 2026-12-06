import type { ProviderFailure } from "@mp-lb/simplcode-contracts";
import { makeProviderFailure } from "@mp-lb/simplcode-provider-core/server/failure";
import { KeyRejected } from "../../api/KeyRejected.ts";
import { errorMessage } from "../errorMessage.ts";

/** Why a reply failed, for the feed: a turned-down key, or the API's own words. */
export const replyFailure = (
  apiName: string,
  error: unknown,
): ProviderFailure =>
  makeProviderFailure({
    message: errorMessage(apiName, error),
    class: error instanceof KeyRejected ? "permission_error" : "provider_error",
    code: error instanceof KeyRejected ? "key_rejected" : null,
    retryable: error instanceof KeyRejected ? false : null,
  });
