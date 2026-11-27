// Stub for T3 Code's apps/server/src/assets/WorkspacePreviewRevisions.ts.
// Simplcode doesn't preview workspace HTML: no page is tracked.
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export const MAX_TRACKED_FILES_PER_DOCUMENT = 256;

/** One opened HTML page: the canonical workspace root and the page's path below it. */
export interface PreviewDocument {
  readonly workspaceRoot: string;
  readonly entryRelativePath: string;
}

export class WorkspacePreviewRevisions extends Context.Service<
  WorkspacePreviewRevisions,
  {
    readonly revision: (
      document: PreviewDocument,
    ) => Effect.Effect<string | undefined>;
    readonly observe: (
      document: PreviewDocument,
      relativePath: string,
    ) => Effect.Effect<void>;
  }
>()("t3/assets/WorkspacePreviewRevisions") {}

export const layer = Layer.succeed(WorkspacePreviewRevisions, {
  revision: () => Effect.succeed(undefined),
  observe: () => Effect.void,
});
