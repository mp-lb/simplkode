// Stub for T3 Code's apps/server/src/project/RepositoryIdentityResolver.ts.
// T3 identifies a project's repository from its git remotes. Simplcode doesn't
// integrate with git, so no folder has a repository identity.
import type { RepositoryIdentity } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export class RepositoryIdentityResolver extends Context.Service<
  RepositoryIdentityResolver,
  {
    readonly resolve: (
      cwd: string,
      options?: { readonly refresh?: boolean },
    ) => Effect.Effect<RepositoryIdentity | null>;
  }
>()("t3/project/RepositoryIdentityResolver") {}

export const layer = Layer.succeed(RepositoryIdentityResolver, {
  resolve: () => Effect.succeed(null),
});
