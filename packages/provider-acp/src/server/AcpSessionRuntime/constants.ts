import * as Duration from "effect/Duration";

export const MAX_SHOWN_TOOL_CALL_IDS = 256;

export const defaultSessionLoadTimeout = Duration.seconds(90);

// A live child that never answers the handshake would otherwise hold the start open forever.
export const startupRequestTimeout = Duration.seconds(90);

export const defaultSessionLoadReplayIdleGap = Duration.seconds(2);

export const defaultCancelTimeout = Duration.seconds(15);

export const maxStartupMetadataUpdates = 32;

// Antigravity can emit an accepted 16 KiB Google authorization URL on stderr.
export const maxStderrChunkLength = 32_768;
