import { ProviderDriverKind } from "@mp-lb/simplcode-contracts";

export const OPENCODE_PROVIDER = ProviderDriverKind.make("opencode");

export const OPENCODE_SDK_PROTOCOL = "opencode-sdk.sse" as const;

export const OPENCODE_STOP_CONFIRM_TIMEOUT_MS = 10_000;
