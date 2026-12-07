import {
  OrchestratorMcpFailure,
  type ProviderInstanceId,
  type ServerProvider,
  type ServerProviderModel,
} from "@mp-lb/simplkode-contracts";
import type { ModelChoice, Provider } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import { toProviderId } from "../../../sessions/translate/providerIds.ts";
import { toProvider } from "../../../sessions/translate/toProvider.ts";

const LISTED_MODEL_LIMIT = 8;

interface ProviderEntry {
  readonly server: ServerProvider;
  readonly client: Provider;
}

const findProviderEntry = (
  entries: ReadonlyArray<ProviderEntry>,
  requested: string,
): ProviderEntry | undefined => {
  const wanted = requested.toLowerCase();
  return entries.find(
    (entry) =>
      entry.client.id.toLowerCase() === wanted ||
      entry.server.instanceId.toLowerCase() === wanted,
  );
};

const matchModel = (
  models: ReadonlyArray<ServerProviderModel>,
  requested: string,
): ServerProviderModel | undefined => {
  const wanted = requested.toLowerCase();
  return (
    models.find((candidate) => candidate.slug.toLowerCase() === wanted) ??
    models.find((candidate) =>
      candidate.aliases?.some((alias) => alias.toLowerCase() === wanted),
    )
  );
};

const modelsHint = (models: ReadonlyArray<ServerProviderModel>): string => {
  if (models.length === 0) return "No models are advertised.";
  const listed = models
    .toSorted(
      (a, b) => Number(a.isLegacy ?? false) - Number(b.isLegacy ?? false),
    )
    .slice(0, LISTED_MODEL_LIMIT);
  const omitted = models.length - listed.length;
  return `Available models: ${listed.map((model) => model.slug).join(", ")}${
    omitted > 0 ? ` and ${omitted} more` : ""
  }.`;
};

const readyProvidersHint = (entries: ReadonlyArray<ProviderEntry>): string => {
  const ready = entries
    .filter((entry) => entry.client.status === "ready")
    .map((entry) => entry.client.id);
  return ready.length === 0
    ? "No providers are currently ready."
    : `Ready providers: ${ready.join(", ")}.`;
};

/**
 * Resolves an optional `provider` / `model` suggestion for a draft against the
 * server's live provider snapshots. Accepts both simplkode provider ids (e.g.
 * `claude`) and engine instance ids (e.g. `claudeAgent`), plus model aliases.
 */
export const resolveDraftModel = (input: {
  readonly provider: string | undefined;
  readonly model: string | undefined;
  readonly callerProviderInstanceId: ProviderInstanceId;
  readonly serverProviders: ReadonlyArray<ServerProvider>;
}): Effect.Effect<ModelChoice | null, OrchestratorMcpFailure> => {
  if (input.provider === undefined && input.model === undefined) {
    return Effect.succeed(null);
  }

  const entries: Array<ProviderEntry> = input.serverProviders.flatMap(
    (server) => {
      const client = toProvider(server);
      return client === null ? [] : [{ server, client }];
    },
  );
  const readyEntries = entries.filter(
    (entry) => entry.client.status === "ready",
  );

  if (input.provider !== undefined) {
    const entry = findProviderEntry(entries, input.provider);
    if (entry === undefined) {
      return Effect.fail(
        new OrchestratorMcpFailure({
          code: "provider_unavailable",
          message: `Unknown provider "${input.provider}". ${readyProvidersHint(entries)}`,
        }),
      );
    }
    if (entry.client.status !== "ready") {
      return Effect.fail(
        new OrchestratorMcpFailure({
          code: "provider_unavailable",
          message: `Provider "${entry.client.id}" is unavailable: ${entry.client.message ?? "not ready"}. ${readyProvidersHint(entries)}`,
        }),
      );
    }
    if (input.model === undefined) {
      const picked =
        entry.client.models.find((model) => model.isDefault) ??
        entry.client.models[0];
      if (picked === undefined) {
        return Effect.fail(
          new OrchestratorMcpFailure({
            code: "model_unavailable",
            message: `Provider "${entry.client.id}" has no models available.`,
          }),
        );
      }
      return Effect.succeed({ provider: entry.client.id, model: picked.id });
    }
    if (entry.server.models.length === 0) {
      return Effect.succeed({ provider: entry.client.id, model: input.model });
    }
    const matched = matchModel(entry.server.models, input.model);
    if (matched === undefined) {
      return Effect.fail(
        new OrchestratorMcpFailure({
          code: "model_unavailable",
          message: `Model "${input.model}" is not offered by provider "${entry.client.id}". ${modelsHint(entry.server.models)}`,
        }),
      );
    }
    return Effect.succeed({ provider: entry.client.id, model: matched.slug });
  }

  // Only `model` was specified: try the caller's provider first, then any ready provider.
  const requestedModel = input.model!;
  const callerProviderId = toProviderId(input.callerProviderInstanceId);
  const callerEntry = readyEntries.find(
    (entry) => entry.client.id === callerProviderId,
  );
  if (callerEntry !== undefined) {
    if (callerEntry.server.models.length === 0) {
      return Effect.succeed({
        provider: callerEntry.client.id,
        model: requestedModel,
      });
    }
    const matched = matchModel(callerEntry.server.models, requestedModel);
    if (matched !== undefined) {
      return Effect.succeed({
        provider: callerEntry.client.id,
        model: matched.slug,
      });
    }
  }

  const otherMatches = readyEntries
    .filter((entry) => entry !== callerEntry)
    .flatMap((entry) => {
      const matched = matchModel(entry.server.models, requestedModel);
      return matched === undefined
        ? []
        : [{ provider: entry.client.id, model: matched.slug }];
    });

  if (otherMatches.length === 1) {
    return Effect.succeed(otherMatches[0]!);
  }
  if (otherMatches.length > 1) {
    return Effect.fail(
      new OrchestratorMcpFailure({
        code: "invalid_request",
        message: `Model "${requestedModel}" matches multiple providers (${otherMatches.map((m) => m.provider).join(", ")}). Specify \`provider\` as well.`,
      }),
    );
  }

  const hint =
    callerEntry !== undefined
      ? modelsHint(callerEntry.server.models)
      : readyProvidersHint(entries);
  return Effect.fail(
    new OrchestratorMcpFailure({
      code: "model_unavailable",
      message: `Model "${requestedModel}" is not offered by any ready provider. ${hint}`,
    }),
  );
};
