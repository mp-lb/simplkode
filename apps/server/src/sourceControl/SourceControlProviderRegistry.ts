// Stub for T3 Code's apps/server/src/sourceControl/SourceControlProviderRegistry.ts.
// Simplcode doesn't port source control integrations (GitHub, GitLab, …), so
// no link resolves to a pull request or issue. Grow this only as ported code
// needs more of the upstream interface.
import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export interface SourceControlLinkSubject {
  readonly title: string;
  readonly body?: string | undefined;
}

export class SourceControlProviderRegistry extends Context.Service<
  SourceControlProviderRegistry,
  {
    readonly resolveLink: (input: {
      readonly cwd: string;
      readonly url: URL;
    }) => Effect.Effect<SourceControlLinkSubject, unknown> | undefined;
  }
>()("t3/sourceControl/SourceControlProviderRegistry") {}

export const layer = Layer.succeed(SourceControlProviderRegistry, {
  resolveLink: () => undefined,
});
