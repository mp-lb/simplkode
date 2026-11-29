import type * as ProviderEventLoggers from "@mp-lb/simplcode-provider-core/server/ProviderEventLoggers";
import type { ProviderInstanceId } from "@mp-lb/simplcode-contracts";
import { OpenCodeSettings } from "../../settings.ts";

export interface OpenCodeAdapterOptions {
  readonly instanceId: ProviderInstanceId;
  readonly settings: OpenCodeSettings;
  readonly environment: NodeJS.ProcessEnv;
  readonly nativeEventLogger?: ProviderEventLoggers.EventNdjsonLogger;
}
