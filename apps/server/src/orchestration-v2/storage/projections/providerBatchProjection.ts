import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import type * as SqlClient from "effect/sql/SqlClient";
import { NodeId, ThreadId } from "@mp-lb/simplcode-contracts";

// The provider batch owns the writer, so no other write can change these rows before it commits.
export interface ProviderBatchProjection {
  readonly nodeReads: Map<NodeId, string | undefined>;
  /** Thread `updated_at` bumps, written once by `writeThreadTouches` before the batch commits. */
  readonly threadTouches: Map<ThreadId, string>;
}

export class ProviderBatchProjectionState extends Context.Reference<
  ProviderBatchProjection | undefined
>("t3/orchestration-v2/ProjectionStore/ProviderBatchProjectionState", {
  defaultValue: () => undefined,
}) {}

// Runs per projected event or once per batch; the projection or batch commit span traces it.
export const writeThreadTouches = Effect.fnUntraced(function* (
  sql: SqlClient.SqlClient,
  touches: ReadonlyMap<ThreadId, string>,
) {
  for (const [threadId, updatedAt] of touches) {
    yield* sql`
      UPDATE orchestration_v2_projection_threads
      SET
        updated_at = ${updatedAt},
        payload_json = json_set(payload_json, '$.updatedAt', ${updatedAt})
      WHERE thread_id = ${threadId}
    `;
  }
});
