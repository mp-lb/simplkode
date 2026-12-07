import * as HostProcess from "@mp-lb/simplkode-shared/HostProcess";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as McpProviderSessions from "@mp-lb/simplkode-provider-core/server/McpProviderSessions";
import type * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import {
  resolveSettings as resolveClaudeSettings,
  type Settings as ClaudeSdkSettings,
} from "@anthropic-ai/claude-agent-sdk";
import type { ModelSelection, ThreadId } from "@mp-lb/simplkode-contracts";
import { discoverClaudeSkills } from "../skills.ts";
import { compileClaudeModelSelection } from "../claudeModelOptions.ts";
import { claudeLocalSettingsDirectory, resolveClaudeHomePath } from "../ClaudeHome.ts";
import {
  BUNDLED_CLAUDE_MODEL_CATALOG,
  resolveClaudeCatalogContextWindowTokens,
  scopeClaudeModelCatalog,
} from "../ClaudeModelCatalog.ts";
import { resolveClaudeModeAvailability } from "./runtimePolicy.ts";
import {
  decodeClaudeCompactSettings,
  decodeClaudeCompactWindow,
  decodeClaudeEnvSettings,
  decodeClaudePromptCacheTtl,
  decodeClaudeSubagentCacheSettings,
} from "./settingsFiles.ts";
import { queryRunnerError } from "./errors.ts";
import { claudeToolSearchOverride } from "./queryOptions.ts";
import { isClaudeEnvTruthy } from "./tokenUsage.ts";
import type { ClaudeAdapterOptions } from "./options.ts";


/** What every session of one Claude adapter shares: its options, services and settings readers. */
export const makeClaudeAdapterContext = Effect.fnUntraced(function* (adapterOptions: ClaudeAdapterOptions) {
  const mcpSessions = yield* McpProviderSessions.McpProviderSessions;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const serverSettings = Option.fromNullishOr(adapterOptions.serverSettings);
  const { attachmentsDir, fileSystem, path, random, idAllocator, queryRunner } = adapterOptions;
  const loadModelCatalog = (
    adapterOptions.modelCatalog ?? Effect.succeed(BUNDLED_CLAUDE_MODEL_CATALOG)
  ).pipe(
    Effect.map((catalog) => scopeClaudeModelCatalog(catalog, adapterOptions.settings.customModels)),
  );
  // Reloaded at each turn and steer so downloaded manifest updates apply without a release.
  const modelCatalogCell = { value: yield* loadModelCatalog };
  // Results report the window Claude Code compacts against; outside the catalog it is the only source.
  const reportedContextWindows = new Map<string, number>();
  const claudeContextWindow = (modelSelection: ModelSelection): number | null =>
    resolveClaudeCatalogContextWindowTokens(modelCatalogCell.value, modelSelection) ??
    reportedContextWindows.get(
      compileClaudeModelSelection(modelSelection, modelCatalogCell.value).apiModelId,
    ) ??
    null;
  const continuationRequests = adapterOptions.continuationRequests ?? {
    offer: () => Effect.void,
  };
  const homePath = yield* resolveClaudeHomePath(
    adapterOptions.settings,
    adapterOptions.environment,
  ).pipe(Effect.provideService(Path.Path, path));
  const hostEnvironment = yield* HostProcess.Environment;
  const hostPlatform = yield* HostProcess.Platform;
  const customHome =
    adapterOptions.settings.homePath.trim().length > 0 ||
    adapterOptions.environment.CLAUDE_CONFIG_DIR !== hostEnvironment.CLAUDE_CONFIG_DIR;
  const announcedBypassDowngrades = new Set<ThreadId>();
  // Native session ids, so a resumed session does not repeat its notice.
  const announcedAutoFallbacks = new Set<string>();
  const resolveBypassAvailability = (cwd: string | null) =>
    resolveClaudeModeAvailability({
      settings: adapterOptions.settings,
      homePath,
      customHome,
      cwd,
      fileSystem,
      path,
    });
  const routeModelCatalog = adapterOptions.routeModelCatalog ?? Effect.succeed;
  // Claude Code's own subagent TTL setting, in its precedence order. Unset or unreadable means
  // Anthropic's default applies.
  const resolveSubagentPromptCacheTtl = Effect.fn("ClaudeAdapter.resolveSubagentPromptCacheTtl")(
    function* (cwd: string | null) {
      const fromEnvironment = decodeClaudePromptCacheTtl(
        adapterOptions.environment.CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL,
      );
      if (Option.isSome(fromEnvironment)) return fromEnvironment.value;
      const resolved = yield* Effect.tryPromise({
        try: () =>
          resolveClaudeSettings({
            ...(cwd === null ? {} : { cwd }),
            settingSources: customHome ? ["project", "local"] : ["user", "project", "local"],
          }),
        catch: (cause) => queryRunnerError(cause, "resolveSettings"),
      }).pipe(Effect.orElseSucceed(() => undefined));
      const home = customHome
        ? yield* fileSystem.readFileString(path.join(homePath, "settings.json")).pipe(
            Effect.flatMap(decodeClaudeSubagentCacheSettings),
            Effect.orElseSucceed(() => ({ subagentPromptCacheTtl: undefined })),
          )
        : undefined;
      return resolved?.effective.subagentPromptCacheTtl ?? home?.subagentPromptCacheTtl;
    },
  );
  const readSettingsEnv = (filePath: string, name: string) =>
    fileSystem.readFileString(filePath).pipe(
      Effect.flatMap(decodeClaudeEnvSettings),
      Effect.map((settings) => {
        const value = settings.env?.[name];
        return typeof value === "string" ? value : undefined;
      }),
      Effect.orElseSucceed(() => undefined),
    );
  const settingsFilesByPrecedence = Effect.fn("ClaudeAdapter.settingsFilesByPrecedence")(
    function* (cwd: string | null) {
      const localDirectory =
        cwd === null
          ? null
          : yield* claudeLocalSettingsDirectory(cwd).pipe(
              Effect.provideService(FileSystem.FileSystem, fileSystem),
              Effect.provideService(Path.Path, path),
            );
      return [
        ...(cwd === null || localDirectory === null
          ? []
          : [
              path.join(localDirectory, ".claude", "settings.local.json"),
              ...(localDirectory === cwd ? [] : [path.join(cwd, ".claude", "settings.local.json")]),
              path.join(cwd, ".claude", "settings.json"),
            ]),
        path.join(homePath, "settings.json"),
      ];
    },
  );
  // Settings env beats the process env, --settings over local over project over user, and a local
  // file an older Claude Code left in cwd applies under the root one. resolveSettings reads local
  // from cwd only.
  const resolveClaudeEnv = Effect.fn("ClaudeAdapter.resolveClaudeEnv")(function* (
    cwd: string | null,
    launchArgSettings: ClaudeSdkSettings | undefined,
    name: string,
  ) {
    const launchValue = launchArgSettings?.env?.[name];
    if (typeof launchValue === "string") return launchValue;
    for (const settingsFile of yield* settingsFilesByPrecedence(cwd)) {
      const value = yield* readSettingsEnv(settingsFile, name);
      if (value !== undefined) return value;
    }
    return adapterOptions.environment[name];
  });
  const resolveToolSearchOverride = (
    cwd: string | null,
    launchArgSettings: ClaudeSdkSettings | undefined,
  ) =>
    resolveClaudeEnv(cwd, launchArgSettings, "ENABLE_TOOL_SEARCH").pipe(
      Effect.map(claudeToolSearchOverride),
    );
  const resolveAutoCompactWindow = Effect.fn("ClaudeAdapter.resolveAutoCompactWindow")(function* (
    cwd: string | null,
    modelSelection: ModelSelection,
    launchArgSettings: ClaudeSdkSettings | undefined,
  ) {
    // With auto-compaction off Claude never compacts, so there is no threshold to report.
    for (const name of ["DISABLE_COMPACT", "DISABLE_AUTO_COMPACT"]) {
      const value = yield* resolveClaudeEnv(cwd, launchArgSettings, name);
      if (isClaudeEnvTruthy(value)) return "";
    }
    const launchEnabled = launchArgSettings?.autoCompactEnabled;
    let autoCompactEnabled = typeof launchEnabled === "boolean" ? launchEnabled : undefined;
    for (const settingsFile of yield* settingsFilesByPrecedence(cwd)) {
      if (autoCompactEnabled !== undefined) break;
      const settings = yield* fileSystem.readFileString(settingsFile).pipe(
        Effect.flatMap(decodeClaudeCompactSettings),
        Effect.orElseSucceed(() => undefined),
      );
      if (typeof settings?.autoCompactEnabled === "boolean") {
        autoCompactEnabled = settings.autoCompactEnabled;
      }
    }
    if (autoCompactEnabled === false) return "";
    if (adapterOptions.settings.autoCompactWindow !== "")
      return adapterOptions.settings.autoCompactWindow;
    const validWindow = (value: unknown) => {
      const selected = Option.getOrUndefined(decodeClaudeCompactWindow(value));
      return typeof selected === "number" && selected >= 100_000 && selected <= 1_000_000
        ? String(selected)
        : undefined;
    };
    // Claude gives CLAUDE_CODE_AUTO_COMPACT_WINDOW precedence over the autoCompactWindow keys.
    const envValue = yield* resolveClaudeEnv(
      cwd,
      launchArgSettings,
      "CLAUDE_CODE_AUTO_COMPACT_WINDOW",
    );
    const envWindow = envValue === undefined ? undefined : validWindow(Number(envValue));
    if (envWindow !== undefined) return envWindow;
    const model = compileClaudeModelSelection(modelSelection).apiModelId.replace(/\[1m\]$/i, "");
    const windowFrom = (settings: unknown) => {
      if (typeof settings !== "object" || settings === null) return undefined;
      const models = Reflect.get(settings, "modelSettings");
      const modelSetting =
        typeof models === "object" && models !== null ? Reflect.get(models, model) : undefined;
      const modelWindow =
        typeof modelSetting === "object" && modelSetting !== null
          ? Reflect.get(modelSetting, "autoCompactWindow")
          : undefined;
      return modelWindow === "auto"
        ? ""
        : (validWindow(modelWindow) ?? validWindow(Reflect.get(settings, "autoCompactWindow")));
    };
    const launchWindow = windowFrom(launchArgSettings);
    if (launchWindow !== undefined) return launchWindow;
    for (const settingsFile of yield* settingsFilesByPrecedence(cwd)) {
      const settings = yield* fileSystem.readFileString(settingsFile).pipe(
        Effect.flatMap(decodeClaudeCompactSettings),
        Effect.orElseSucceed(() => undefined),
      );
      const value = windowFrom(settings);
      if (value !== undefined) return value;
    }
    return "";
  });
  const userInvocableSkills = (cwd: string | null, extraDirectories?: ReadonlyArray<string>) =>
    discoverClaudeSkills(
      adapterOptions.settings,
      cwd ?? undefined,
      adapterOptions.environment,
      extraDirectories,
    ).pipe(
      Effect.map(
        (skills) =>
          new Map(
            skills
              .filter((skill) => skill.enabled && skill.userInvocable !== false)
              .map((skill) => [skill.name, skill]),
          ),
      ),
      Effect.provideService(FileSystem.FileSystem, fileSystem),
      Effect.provideService(Path.Path, path),
    );
  // Outlives sessions: idle release reopens one every few minutes. A connected server is forgotten,
  // so losing its sign-in later is announced again.
  const announcedMcpSignIns = new Set<string>();
  const mcpSignInKey = (nativeThreadId: string, server: string) =>
    `${nativeThreadId}\u0000${server}`;
  return {
    adapterOptions,
    mcpSessions,
    spawner,
    serverSettings,
    attachmentsDir,
    fileSystem,
    path,
    random,
    idAllocator,
    queryRunner,
    loadModelCatalog,
    modelCatalogCell,
    reportedContextWindows,
    claudeContextWindow,
    continuationRequests,
    homePath,
    hostEnvironment,
    hostPlatform,
    customHome,
    announcedBypassDowngrades,
    announcedAutoFallbacks,
    resolveBypassAvailability,
    routeModelCatalog,
    resolveSubagentPromptCacheTtl,
    readSettingsEnv,
    settingsFilesByPrecedence,
    resolveClaudeEnv,
    resolveToolSearchOverride,
    resolveAutoCompactWindow,
    userInvocableSkills,
    announcedMcpSignIns,
    mcpSignInKey,
  };
});

export type ClaudeAdapterContext = Effect.Success<ReturnType<typeof makeClaudeAdapterContext>>;

/** What a session's factories start from: the adapter's context and openSession's input. */
export type ClaudeSessionInput = ClaudeAdapterContext & { readonly input: ProviderAdapter.ProviderAdapterOpenSessionInput };
