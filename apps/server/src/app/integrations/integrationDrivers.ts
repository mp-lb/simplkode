import type { IntegrationId } from "@mp-lb/simplcode-app";
import type { IntegrationDriver } from "@mp-lb/simplcode-integration-core";
import { antigravityIntegration } from "@mp-lb/simplcode-provider-antigravity/setup";
import type { AntigravityInstallation } from "@mp-lb/simplcode-provider-antigravity/server/AntigravityInstallation";
import { claudeIntegration } from "@mp-lb/simplcode-provider-claude/setup";
import { openCodeIntegration } from "@mp-lb/simplcode-provider-opencode/setup";
import {
  anthropicIntegration,
  openAiIntegration,
  openRouterIntegration,
} from "@mp-lb/simplcode-provider-quickchat/setup";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

/** What the integrations' steps need from the server. */
export type IntegrationServices = ChildProcessSpawner.ChildProcessSpawner | AntigravityInstallation;

/**
 * Every integration's driver, by id, in the order the integration center
 * lists them. The record's type makes each `IntegrationId` need one.
 */
export const integrationDrivers: Record<IntegrationId, IntegrationDriver<IntegrationServices>> = {
  claude: claudeIntegration,
  opencode: openCodeIntegration,
  antigravity: antigravityIntegration,
  openai: openAiIntegration,
  anthropic: anthropicIntegration,
  openrouter: openRouterIntegration,
};
