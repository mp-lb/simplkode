// Stub for T3 Code's apps/server/src/sourceControl/SourceControlProviderRegistry.ts.
// Simplcode doesn't port source control integrations (GitHub, GitLab, …), so
// no link resolves to a pull request or issue, and every provider lookup
// fails as unsupported. Grow this only as ported code needs more of the
// upstream interface.
import {
  SourceControlProviderError,
  SourceControlProviderKind,
} from "@mp-lb/simplcode-contracts";
import type * as SourceControlProvider from "@mp-lb/simplcode-source-control-core/server/SourceControlProvider";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export type { SourceControlLinkSubject } from "@mp-lb/simplcode-source-control-core/server/SourceControlProvider";

export interface SourceControlProviderHandle {
  readonly provider: SourceControlProvider.SourceControlProvider["Service"];
  readonly context: SourceControlProvider.SourceControlProviderContext | null;
}

export class SourceControlProviderRegistry extends Context.Service<
  SourceControlProviderRegistry,
  {
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
    readonly resolveLink: SourceControlProvider.ResolveSourceControlLink;
    readonly get: (
      kind: SourceControlProviderKind,
    ) => Effect.Effect<
      SourceControlProvider.SourceControlProvider["Service"],
      SourceControlProviderError
    >;
    readonly resolveHandle: (input: {
      readonly cwd: string;
      readonly context?: SourceControlProvider.SourceControlProviderContext;
    }) => Effect.Effect<SourceControlProviderHandle, SourceControlProviderError>;
    readonly resolve: (input: {
      readonly cwd: string;
    }) => Effect.Effect<
      SourceControlProvider.SourceControlProvider["Service"],
      SourceControlProviderError
    >;
  }
>()("t3/sourceControl/SourceControlProviderRegistry") {}

const unsupported = (operation: string, cwd: string, kind = "unknown") =>
  new SourceControlProviderError({
    provider: SourceControlProviderKind.make(kind),
    operation,
    cwd,
    detail: "Simplcode doesn't integrate with source control hosts.",
  });

export const layer = Layer.succeed(SourceControlProviderRegistry, {
  resolveLink: () => undefined,
  get: (kind) => Effect.fail(unsupported("get", "", kind)),
  resolveHandle: ({ cwd }) => Effect.fail(unsupported("resolveHandle", cwd)),
  resolve: ({ cwd }) => Effect.fail(unsupported("resolve", cwd)),
});
