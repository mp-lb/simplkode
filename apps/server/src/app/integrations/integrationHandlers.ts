import type { IntegrationAction, IntegrationId } from "@mp-lb/simplkode-app";
import type * as Context from "effect/Context";
import * as Stream from "effect/Stream";
import { integrationChanges } from "./integrationChanges.ts";
import type { IntegrationServices } from "./integrationDrivers.ts";
import type { IntegrationEngine } from "./IntegrationEngine.ts";
import type { Prompts } from "./makePrompts.ts";
import { runIntegration } from "./runIntegration.ts";

/** The integration center's calls. */
export const integrationHandlers = (deps: {
  readonly engine: IntegrationEngine;
  readonly prompts: Prompts;
  /** What the integrations' steps need, captured from the server. */
  readonly services: Context.Context<IntegrationServices>;
}) => ({
  integrations: () => integrationChanges(deps.engine),
  runIntegration: (input: { readonly id: IntegrationId; readonly action: IntegrationAction }) =>
    runIntegration(deps, input.id, input.action).pipe(Stream.provideContext(deps.services)),
  answerIntegration: (input: {
    readonly runId: string;
    readonly promptId: string;
    readonly value: string;
  }) => deps.prompts.answer(input.runId, input.promptId, input.value),
});
