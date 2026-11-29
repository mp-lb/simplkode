import * as Schema from "effect/Schema";
import { ProviderInstanceId } from "@mp-lb/simplcode-contracts";

export class ThreadManagementProviderInstanceDisabledError extends Schema.TaggedError<ThreadManagementProviderInstanceDisabledError>()(
  "ThreadManagementProviderInstanceDisabledError",
  {
    instanceId: ProviderInstanceId,
  },
) {
  override get message(): string {
    return `Provider instance "${this.instanceId}" is disabled.`;
  }
}

export const ThreadManagementError = Schema.Union([ThreadManagementProviderInstanceDisabledError]);
export type ThreadManagementError = typeof ThreadManagementError.Type;
