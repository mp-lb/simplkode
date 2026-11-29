import * as Effect from "effect/Effect";
import type * as FileSystem from "effect/FileSystem";
import type * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import {
  type PermissionMode,
  resolveSettings as resolveClaudeSettings,
} from "@anthropic-ai/claude-agent-sdk";
import { ClaudeSettings, type ProviderRuntimeModeLimitReason } from "@mp-lb/simplcode-contracts";
import { CLAUDE_READ_ONLY_ALLOWED_TOOLS, type ClaudeAgentSdkQueryTools } from "./queryTypes.ts";
import {
  type ClaudeBypassSettings,
  claudeSdkBypassSettings,
  decodeClaudeBypassSettings,
  decodeClaudeLaunchArgBypassSettings,
} from "./settingsFiles.ts";
import { queryRunnerError } from "./errors.ts";
import { readClaudeLaunchArgSettings } from "./launchArgs.ts";
import type { ActiveClaudeTurnContext } from "./sessionState.ts";

const ClaudeRuntimeSandboxPolicyKind = Schema.Struct({
  type: Schema.Literals(["dangerFullAccess", "externalSandbox", "readOnly", "workspaceWrite"]),
});

type ClaudeRuntimeSandboxPolicy = typeof ClaudeRuntimeSandboxPolicyKind.Type;

type ClaudeRuntimeSandboxPolicyKindName = ClaudeRuntimeSandboxPolicy["type"];

const isClaudeRuntimeSandboxPolicyKind = Schema.is(ClaudeRuntimeSandboxPolicyKind);

const ClaudeRuntimeReadOnlyFullAccessSandboxPolicy = Schema.Struct({
  type: Schema.Literal("readOnly"),
  access: Schema.Struct({
    type: Schema.Literal("fullAccess"),
  }),
});

const isClaudeRuntimeReadOnlyFullAccessSandboxPolicy = Schema.is(
  ClaudeRuntimeReadOnlyFullAccessSandboxPolicy,
);

export function sandboxPolicyKindForClaudeRuntimePolicy(
  runtimePolicy: ProviderAdapter.ProviderAdapterV2RuntimePolicy,
): ClaudeRuntimeSandboxPolicyKindName | undefined {
  return runtimePolicy.sandboxPolicy !== undefined &&
    isClaudeRuntimeSandboxPolicyKind(runtimePolicy.sandboxPolicy)
    ? runtimePolicy.sandboxPolicy.type
    : undefined;
}

function readOnlyPolicyAllowsGlobalReads(
  runtimePolicy: ProviderAdapter.ProviderAdapterV2RuntimePolicy,
): boolean {
  return (
    runtimePolicy.sandboxPolicy !== undefined &&
    isClaudeRuntimeReadOnlyFullAccessSandboxPolicy(runtimePolicy.sandboxPolicy)
  );
}

export function permissionModeForClaudeRuntimePolicy(
  runtimePolicy: ProviderAdapter.ProviderAdapterV2RuntimePolicy,
): PermissionMode {
  if (runtimePolicy.approvalPolicy === "never") {
    switch (sandboxPolicyKindForClaudeRuntimePolicy(runtimePolicy)) {
      case "readOnly":
        return "dontAsk";
      case "dangerFullAccess":
      case "externalSandbox":
        return "bypassPermissions";
      case "workspaceWrite":
      case undefined:
        return runtimePolicy.runtimeMode === "approval-required"
          ? "dontAsk"
          : runtimePolicy.runtimeMode === "auto-accept-edits"
            ? "acceptEdits"
            : "bypassPermissions";
    }
  }
  if (runtimePolicy.approvalPolicy !== undefined && runtimePolicy.approvalPolicy !== "never") {
    return "default";
  }

  switch (sandboxPolicyKindForClaudeRuntimePolicy(runtimePolicy)) {
    case "readOnly":
      return "dontAsk";
    case "dangerFullAccess":
      return runtimePolicy.runtimeMode === "approval-required" ? "default" : "bypassPermissions";
    case "externalSandbox":
    case "workspaceWrite":
    case undefined:
      break;
  }

  switch (runtimePolicy.runtimeMode) {
    case "approval-required":
      return "default";
    case "auto-accept-edits":
      return "acceptEdits";
    case "auto":
      return "auto";
    case "full-access":
      return "bypassPermissions";
  }
}

export interface ClaudeRuntimeQueryPolicy {
  readonly permissionMode: PermissionMode;
  readonly tools?: ClaudeAgentSdkQueryTools;
  readonly allowedTools?: ReadonlyArray<string>;
  readonly allowDangerouslySkipPermissions?: true;
  readonly installPermissionCallback: boolean;
}

export interface ClaudeBypassAvailability {
  readonly bypassDisabled: boolean;
  readonly autoDisabled: boolean;
  /** The settings that turn auto mode off; the broadest one when several do. */
  readonly autoDisabledBy?: ProviderRuntimeModeLimitReason;
}

const CLAUDE_BYPASS_FULLY_AVAILABLE: ClaudeBypassAvailability = {
  bypassDisabled: false,
  autoDisabled: false,
};

export function claudeRuntimeQueryPolicyForRuntimePolicy(
  runtimePolicy: ProviderAdapter.ProviderAdapterV2RuntimePolicy,
  availability: ClaudeBypassAvailability = CLAUDE_BYPASS_FULLY_AVAILABLE,
): ClaudeRuntimeQueryPolicy {
  const requestedMode = permissionModeForClaudeRuntimePolicy(runtimePolicy);
  const downgraded = requestedMode === "bypassPermissions" && availability.bypassDisabled;
  const permissionMode = downgraded
    ? availability.autoDisabled
      ? "default"
      : "auto"
    : requestedMode;
  const readOnlyTools =
    sandboxPolicyKindForClaudeRuntimePolicy(runtimePolicy) === "readOnly"
      ? CLAUDE_READ_ONLY_ALLOWED_TOOLS
      : undefined;
  const allowedTools =
    readOnlyTools !== undefined && readOnlyPolicyAllowsGlobalReads(runtimePolicy)
      ? readOnlyTools
      : undefined;
  // acceptEdits approves edits before the callback; the callback must ask for everything else.
  // Auto sends back what its review leaves open, and every tool where Claude cannot run in Auto.
  const installPermissionCallback =
    downgraded ||
    permissionMode === "auto" ||
    (runtimePolicy.approvalPolicy === undefined
      ? runtimePolicy.runtimeMode === "approval-required" ||
        runtimePolicy.runtimeMode === "auto-accept-edits"
      : runtimePolicy.approvalPolicy !== "never");

  return {
    permissionMode,
    ...(readOnlyTools === undefined ? {} : { tools: readOnlyTools }),
    ...(allowedTools === undefined ? {} : { allowedTools }),
    ...(permissionMode === "bypassPermissions" ? { allowDangerouslySkipPermissions: true } : {}),
    installPermissionCallback,
  };
}

function claudeBypassAvailability(
  settings: typeof ClaudeBypassSettings.Type,
): ClaudeBypassAvailability {
  return {
    bypassDisabled: settings.permissions?.disableBypassPermissionsMode === "disable",
    autoDisabled:
      settings.disableAutoMode === "disable" || settings.permissions?.disableAutoMode === "disable",
  };
}

const CLAUDE_AUTO_DISABLED_BY_ORDER = [
  "managed-settings",
  "user-settings",
  "project-settings",
] as const satisfies ReadonlyArray<ProviderRuntimeModeLimitReason>;

/**
 * Which of Claude's permission modes its settings turn off for `cwd`, read from the settings
 * files without starting Claude. A setting cannot say what Claude decides at start-up, so a mode
 * reported available here can still be refused.
 */
export const resolveClaudeModeAvailability = Effect.fn("ClaudeAdapterV2.resolveModeAvailability")(
  function* (input: {
    readonly settings: ClaudeSettings;
    readonly homePath: string;
    /** The SDK's user source is the host's home, so a custom one is read here. */
    readonly customHome: boolean;
    readonly cwd: string | null;
    readonly fileSystem: FileSystem.FileSystem;
    readonly path: Path.Path;
  }) {
    const { fileSystem, path, homePath, customHome, cwd } = input;
    const readBypassSettings = (filePath: string) =>
      fileSystem.readFileString(filePath).pipe(
        Effect.flatMap(decodeClaudeBypassSettings),
        Effect.catchReason("PlatformError", "NotFound", () =>
          Effect.succeed({} as typeof ClaudeBypassSettings.Type),
        ),
      );
    // resolveSettings does not initialize remote-cache eligibility in the SDK host.
    // Keep the payload intact so the SDK also honors managedSourcesBehavior.
    const remote = yield* readBypassSettings(path.join(homePath, "remote-settings.json"));
    const home = customHome ? yield* readBypassSettings(path.join(homePath, "settings.json")) : {};
    const resolved = yield* Effect.tryPromise({
      try: () =>
        resolveClaudeSettings({
          ...(cwd === null ? {} : { cwd }),
          settingSources: customHome ? ["project", "local"] : ["user", "project", "local"],
          serverManagedSettings: claudeSdkBypassSettings(remote),
        }),
      catch: (cause) => queryRunnerError(cause, "resolveSettings"),
    });
    const launchArgSettings = yield* readClaudeLaunchArgSettings({
      settings: input.settings,
      cwd,
      fileSystem,
      path,
    });
    const launch = yield* decodeClaudeLaunchArgBypassSettings(launchArgSettings ?? {});
    const sources = [resolved.effective, home, remote, launch].map(claudeBypassAvailability);
    const autoDisabledBy = new Set<ProviderRuntimeModeLimitReason>();
    if (claudeBypassAvailability(remote).autoDisabled) autoDisabledBy.add("managed-settings");
    // T3's own launch arguments and a custom Claude home are the person's, like user settings.
    if ([home, launch].some((source) => claudeBypassAvailability(source).autoDisabled)) {
      autoDisabledBy.add("user-settings");
    }
    for (const { source, settings } of resolved.sources) {
      if (!claudeBypassAvailability(settings).autoDisabled) continue;
      autoDisabledBy.add(
        source === "managed"
          ? "managed-settings"
          : source === "user"
            ? "user-settings"
            : source === "project" || source === "local"
              ? "project-settings"
              : "settings",
      );
    }
    const autoDisabled = sources.some((source) => source.autoDisabled);
    return {
      bypassDisabled: sources.some((source) => source.bypassDisabled),
      autoDisabled,
      ...(autoDisabled
        ? {
            autoDisabledBy:
              CLAUDE_AUTO_DISABLED_BY_ORDER.find((reason) => autoDisabledBy.has(reason)) ??
              ("settings" as const),
          }
        : {}),
    } satisfies ClaudeBypassAvailability;
  },
);

/**
 * What a thread shows when it was asked for Auto and Claude is not running in it. The row shows
 * one line, so the consequence and the reason come first.
 */
export function claudeAutoModeUnavailableNotice(
  reason: ProviderRuntimeModeLimitReason | undefined,
): string {
  const switchMode = "Switch this thread to Supervised or Auto-accept edits";
  switch (reason) {
    case "managed-settings":
      return `Asking about each action: your organization's Claude settings turn auto mode off. ${switchMode}.`;
    case "user-settings":
      return `Asking about each action: your Claude settings turn auto mode off. ${switchMode}, or change the setting.`;
    case "project-settings":
      return `Asking about each action: this project's Claude settings turn auto mode off. ${switchMode}, or change the setting.`;
    case "settings":
      return `Asking about each action: Claude's settings turn auto mode off. ${switchMode}, or change the setting.`;
    case undefined:
      return `Asking about each action: Claude's auto mode is unavailable here, and Claude did not say why. Some models have none. ${switchMode}, or try another model.`;
  }
}

export function requiresClaudeApproval(context: ActiveClaudeTurnContext): boolean {
  // CLI-forwarded requests need a person's decision even under bypass (ask rules,
  // safety checks, or settings fallback). Do not wait for queued init/status updates.
  const policy = context.queryPolicy;
  return policy.installPermissionCallback || policy.permissionMode === "bypassPermissions";
}

export function claudeRuntimeQueryPolicyKey(policy: ClaudeRuntimeQueryPolicy): string {
  return JSON.stringify({
    permissionMode: policy.permissionMode,
    tools: policy.tools,
    allowedTools: policy.allowedTools,
    allowDangerouslySkipPermissions: policy.allowDangerouslySkipPermissions,
    installPermissionCallback: policy.installPermissionCallback,
  });
}
