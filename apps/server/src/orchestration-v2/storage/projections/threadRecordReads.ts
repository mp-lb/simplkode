import * as Effect from "effect/Effect";
import type { OrchestrationV2ThreadProjection, ThreadId } from "@mp-lb/simplcode-contracts";
import {
  isProjectionStoreReadError,
  isProjectionStoreThreadNotFoundError,
  ProjectionStoreReadError,
  ProjectionStoreThreadNotFoundError,
  type ProjectionStoreV2Error,
} from "./projectionErrors.ts";
import type { ProjectionRecords } from "./projectionTypes.ts";
import {
  decodeRows,
  decodeTurnItemPayload,
  ORCHESTRATION_V2_PROJECTION_SCHEMA_VERSION,
  type PayloadRow,
} from "./projectionCodecs.ts";
import { withLocalVisibleTurnItems } from "./turnItemVisibility.ts";
import type { ProjectionSql } from "./projectionSql.ts";
import type { CanonicalProjection } from "./canonicalProjection.ts";
import type { ProjectionStoreV2Shape, ProjectionWindow } from "./ProjectionStore.ts";

/** Whole-thread reads: projections, records, snapshots and windows. */
export const makeThreadRecordReads = (ctx: ProjectionSql & CanonicalProjection) => {
  const { controlReadError, readCanonicalProjection, sql } = ctx;
  const readProjection: (
    threadId: ThreadId,
    window?: ProjectionWindow,
  ) => Effect.Effect<OrchestrationV2ThreadProjection, ProjectionStoreV2Error> = Effect.fn(
    "ProjectionStore.readProjection",
  )(
    function* (threadId: ThreadId, window?: ProjectionWindow) {
      const projection = yield* readCanonicalProjection(threadId, window);
      return withLocalVisibleTurnItems(projection);
    },
    (effect, threadId, _window?) =>
      effect.pipe(
        Effect.mapError((cause) =>
          isProjectionStoreThreadNotFoundError(cause) || isProjectionStoreReadError(cause)
            ? cause
            : new ProjectionStoreReadError({ threadId, cause }),
        ),
      ),
  );

  const getThreadProjection: ProjectionStoreV2Shape["getThreadProjection"] = (threadId) =>
    sql
      .withTransaction(readProjection(threadId))
      .pipe(
        Effect.mapError((cause) =>
          isProjectionStoreThreadNotFoundError(cause) || isProjectionStoreReadError(cause)
            ? cause
            : new ProjectionStoreReadError({ threadId, cause }),
        ),
      );

  const getThreadRecords: ProjectionStoreV2Shape["getThreadRecords"] = (
    threadId,
    fields,
    filter,
  ) =>
    sql.withTransaction(readCanonicalProjection(threadId, undefined, fields, filter)).pipe(
      Effect.map(
        (projection) =>
          Object.fromEntries([
            ["thread", projection.thread],
            ...fields.map((field) => [field, projection[field]]),
          ]) as ProjectionRecords<(typeof fields)[number]>,
      ),
      Effect.mapError(controlReadError(threadId)),
    );

  const getRunProviderRecords: ProjectionStoreV2Shape["getRunProviderRecords"] = Effect.fn(
    "ProjectionStore.getRunProviderRecords",
  )(
    function* (threadId, runId, nodeId) {
      const controls = yield* getThreadRecords(threadId, ["runs", "nodes"], {
        runIds: [runId],
        nodeIds: [nodeId],
      });
      const run = controls.runs[0];
      const attemptIds = run?.activeAttemptId == null ? [] : [run.activeAttemptId];
      const records = yield* getThreadRecords(
        threadId,
        ["providerThreads", "providerTurns", "attempts"],
        {
          providerThreadIds: run?.providerThreadId == null ? [] : [run.providerThreadId],
          providerTurnAttemptIds: attemptIds,
          attemptIds,
        },
      );
      const attemptTurnId = records.attempts[0]?.providerTurnId;
      if (records.providerTurns.length > 0 || attemptTurnId == null)
        return { ...controls, ...records };
      // A steered run's attempt can point at a provider turn that another attempt started.
      const { providerTurns } = yield* getThreadRecords(threadId, ["providerTurns"], {
        providerTurnIds: [attemptTurnId],
      });
      return { ...controls, ...records, providerTurns };
    },
    (effect, threadId, _runId, _nodeId) =>
      sql.withTransaction(effect).pipe(Effect.mapError(controlReadError(threadId))),
  );

  const getThreadSnapshot: ProjectionStoreV2Shape["getThreadSnapshot"] = (threadId) =>
    sql
      .withTransaction(
        Effect.gen(function* () {
          const projection = yield* getThreadProjection(threadId);
          // Deletion keeps a tombstone; a client reads the thread as gone.
          if (projection.thread.deletedAt !== null)
            return yield* new ProjectionStoreThreadNotFoundError({ threadId });
          const rows = yield* sql<{ readonly snapshot_sequence: number | null }>`
            SELECT MAX(sequence) AS snapshot_sequence
            FROM orchestration_events
            WHERE stream_id = ${threadId}
          `;
          return {
            schemaVersion: ORCHESTRATION_V2_PROJECTION_SCHEMA_VERSION,
            snapshotSequence: rows[0]?.snapshot_sequence ?? 0,
            projection,
          };
        }),
      )
      .pipe(
        Effect.mapError((cause) =>
          isProjectionStoreThreadNotFoundError(cause) || isProjectionStoreReadError(cause)
            ? cause
            : new ProjectionStoreReadError({ threadId, cause }),
        ),
      );

  const getThreadSnapshotWindow: ProjectionStoreV2Shape["getThreadSnapshotWindow"] = (
    threadId,
    options,
  ) =>
    sql
      .withTransaction(
        Effect.gen(function* () {
          const projection = yield* readProjection(threadId, {
            rowLimit: options.rowLimit,
            userTurnLimit: options.userTurnLimit,
            deferWork: options.deferWork,
            ...(options.anchorItemId === undefined ? {} : { anchorItemId: options.anchorItemId }),
          });
          if (projection.thread.deletedAt !== null)
            return yield* new ProjectionStoreThreadNotFoundError({ threadId });
          // Pending requests outlive their turn's window; clients read their prompt from the card.
          const retainedIds = new Set(projection.turnItems.map((item) => item.id));
          const pendingCards = (yield* decodeRows(
            decodeTurnItemPayload,
            threadId,
          )(
            yield* sql<PayloadRow>`
                SELECT item.payload_json
                FROM orchestration_v2_projection_runtime_requests AS request
                CROSS JOIN orchestration_v2_projection_turn_items AS item
                  ON item.node_id = request.node_id
                  AND item.type IN ('approval_request', 'user_input_request')
                  AND json_extract(item.payload_json, '$.requestId') = request.runtime_request_id
                WHERE request.thread_id = ${threadId} AND request.status = 'pending'
                  AND item.thread_id = ${threadId}
              `,
          )).filter((item) => !retainedIds.has(item.id));
          const windowProjection =
            pendingCards.length === 0
              ? projection
              : {
                  ...projection,
                  turnItems: [...projection.turnItems, ...pendingCards].toSorted(
                    (left, right) =>
                      left.ordinal - right.ordinal || left.id.localeCompare(right.id),
                  ),
                };
          const rows = yield* sql<{ readonly snapshot_sequence: number | null }>`
              SELECT MAX(sequence) AS snapshot_sequence
              FROM orchestration_events
              WHERE stream_id = ${threadId}
            `;
          return {
            schemaVersion: ORCHESTRATION_V2_PROJECTION_SCHEMA_VERSION,
            snapshotSequence: rows[0]?.snapshot_sequence ?? 0,
            projection: windowProjection,
          };
        }),
      )
      .pipe(
        Effect.mapError((cause) =>
          isProjectionStoreThreadNotFoundError(cause) || isProjectionStoreReadError(cause)
            ? cause
            : new ProjectionStoreReadError({ threadId, cause }),
        ),
      );
  return {
    readProjection,
    getThreadProjection,
    getThreadRecords,
    getRunProviderRecords,
    getThreadSnapshot,
    getThreadSnapshotWindow,
  };
};

export type ThreadRecordReads = ReturnType<typeof makeThreadRecordReads>;
