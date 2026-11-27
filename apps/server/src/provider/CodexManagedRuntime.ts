// Stub for T3 Code's apps/server/src/provider/CodexManagedRuntime.ts.
// Simplcode runs the person's own Codex, never T3's managed Codex with its
// ChatGPT token broker, so only the runtime's type is needed. Grow this only
// as ported code needs more of the upstream interface.
import type { CodexSettings } from "@mp-lb/simplcode-contracts";

export interface CodexEffectiveRuntime {
  readonly config: CodexSettings;
  readonly environment: NodeJS.ProcessEnv;
  readonly revision: string;
}
