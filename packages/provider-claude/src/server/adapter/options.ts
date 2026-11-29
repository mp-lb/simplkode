import type * as SecureRandom from "effect/crypto/SecureRandom";
import type * as Effect from "effect/Effect";
import type * as FileSystem from "effect/FileSystem";
import type * as Path from "effect/Path";
import type * as Ref from "effect/Ref";
import type * as ProviderInstallationGate from "@mp-lb/simplcode-provider-core/server/ProviderInstallationGate";
import type * as ProviderHost from "@mp-lb/simplcode-provider-core/server/ProviderHost";
import type * as IdAllocator from "@mp-lb/simplcode-provider-core/server/IdAllocator";
import type * as ProviderContinuationRequests from "@mp-lb/simplcode-provider-core/server/ProviderContinuationRequests";
import type { Settings as ClaudeSdkSettings } from "@anthropic-ai/claude-agent-sdk";
import { ClaudeSettings, type ProviderInstanceId } from "@mp-lb/simplcode-contracts";
import type { ClaudeModelCatalog } from "../ClaudeModelCatalog.ts";
import type { ClaudeScopedLimitNames } from "../usageLimits.ts";
import type { ManagedServerProvider } from "@mp-lb/simplcode-provider-core/server/snapshot";
import type { ClaudeAgentSdkQueryRunnerShape } from "./queryTypes.ts";

export interface ClaudeAdapterV2Options {
  readonly instanceId: ProviderInstanceId;
  readonly settings: ClaudeSettings;
  readonly modelCatalog?: Effect.Effect<ClaudeModelCatalog>;
  readonly environment: NodeJS.ProcessEnv;
  readonly attachmentsDir: string;
  readonly resolveAttachmentPath: ProviderHost.ProviderHost["Service"]["resolveAttachmentPath"];
  readonly resolveExtractedTextPath: ProviderHost.ProviderHost["Service"]["resolveExtractedTextPath"];
  /** The server's settings, read when an idle session asks whether to compact on resume. */
  readonly serverSettings?: ProviderHost.ProviderHost["Service"]["settings"];
  readonly fileSystem: FileSystem.FileSystem;
  readonly path: Path.Path;
  readonly random: SecureRandom.SecureRandom["Service"];
  readonly idAllocator: IdAllocator.IdAllocatorV2["Service"];
  readonly queryRunner: ClaudeAgentSdkQueryRunnerShape;
  readonly scopedLimitNames?: Ref.Ref<ClaudeScopedLimitNames>;
  readonly onUsageLimits?: ManagedServerProvider["applyUsageLimits"];
  /**
   * Called with the requested cwd on a process's first init message, after its synchronous
   * SessionStart hooks have run, so cwd-keyed workspace scans can be refreshed.
   */
  readonly onSessionInit?: (cwd: string) => Effect.Effect<void>;
  /**
   * Applies Claude Code's reported model ids for a turn's cwd, so turns send ids its backend
   * accepts. Defaults to the catalog unchanged.
   */
  readonly routeModelCatalog?: (
    catalog: ClaudeModelCatalog,
    cwd: string | null,
    launchSettings?: ClaudeSdkSettings,
  ) => Effect.Effect<ClaudeModelCatalog>;
  readonly continuationRequests?: {
    readonly offer: (
      request: ProviderContinuationRequests.ProviderContinuationRequest,
    ) => Effect.Effect<void>;
  };
  readonly installationGate?: ProviderInstallationGate.ProviderInstallationGate["Service"];
}
