import type { IntegrationId } from "@mp-lb/simplkode-app"
import type { FollowedStream } from "../server/FollowedStream"

/** Each integration's running call, so it can be stopped from any screen. */
export const integrationCalls = new Map<IntegrationId, FollowedStream>()
