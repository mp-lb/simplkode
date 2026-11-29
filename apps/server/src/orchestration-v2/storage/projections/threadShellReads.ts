import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import {
  type OrchestrationV2ThreadProjection,
  type OrchestrationV2ThreadShell,
  type OrchestrationV2TurnItem,
  ProviderInstanceId,
  RunId,
  ThreadId,
} from "@mp-lb/simplcode-contracts";
import { threadErrorSummary } from "@mp-lb/simplcode-shared/orchestrationV2ThreadError";
import {
  derivePendingBackgroundWork,
} from "@mp-lb/simplcode-shared/orchestrationV2PendingBackgroundWork";
import { ProjectionStoreReadError } from "./projectionErrors.ts";
import type { ActiveThreadListEntry, ShellSnapshotOptions } from "./projectionTypes.ts";
import {
  decodeProviderThreadPayload,
  decodeRuntimeRequestPayload,
  decodeThreadPayload,
  decodeTurnItemPayload,
  encodeIdList,
  ORCHESTRATION_V2_PROJECTION_SCHEMA_VERSION,
  type PayloadRow,
  type ShellItemCountRow,
  type ShellPendingTurnItemRow,
  type ShellThreadRow,
} from "./projectionCodecs.ts";
import {
  activeProviderGoalForShell,
  pendingRuntimeRequestSummary,
  providerInstanceHistoryForShell,
  shellFromState,
  shellStatusFromStoredRunStatus,
  type ShellThreadState,
} from "./threadShell.ts";
import type { ProjectionSql } from "./projectionSql.ts";
import type { ProjectionStoreV2Shape } from "./ProjectionStore.ts";

const shellIndexLineage = (row: {
  readonly relationship_to_parent: string | null;
  readonly parent_thread_id: string | null;
  readonly root_thread_id: string;
}): OrchestrationV2ThreadShell["lineage"] => ({
  parentThreadId: row.parent_thread_id === null ? null : ThreadId.make(row.parent_thread_id),
  relationshipToParent: row.relationship_to_parent === "subagent" ? "subagent" : null,
  rootThreadId: ThreadId.make(row.root_thread_id),
});

/** Thread shells and lists: the summaries the session list shows. */
export const makeThreadShellReads = (ctx: ProjectionSql) => {
  const { isIdleCompactionMessage, isSilentShellRun, presentedShellRunId, sql } = ctx;
  // Mirrors isBackgroundWakeRunForShell. Stored sources keep the legacy encoding, where a
  // command is background_command and a subagent is background_task with work "subagent".
  const isBackgroundWakeShellRun = (alias: string) => {
    const run = sql.literal(alias);
    return sql`EXISTS (
        SELECT 1 FROM orchestration_v2_projection_messages wake
        WHERE wake.message_id = json_extract(${run}.payload_json, '$.userMessageId')
          AND json_extract(wake.payload_json, '$.notification.source.kind')
            IN ('background_task', 'background_command', 'command', 'monitor')
          AND json_extract(wake.payload_json, '$.notification.source.work') IS NULL
          AND json_extract(wake.payload_json, '$.notification.outcome') = 'updated'
          AND json_extract(wake.payload_json, '$.delegatedCompletion') IS NULL
      ) AND NOT EXISTS (
        SELECT 1 FROM orchestration_v2_projection_messages steer
        WHERE steer.run_id = ${run}.run_id
          AND json_extract(steer.payload_json, '$.createdBy') = 'user'
      )`;
  };

  const selectShellThreadRows = (
    threadId?: ThreadId,
    {
      location,
      familyOf,
      threadIds,
      listedOnly = false,
    }: ShellSnapshotOptions & {
      readonly listedOnly?: boolean;
    } = {},
  ) =>
    sql<ShellThreadRow>`
            SELECT
              t.thread_id,
              t.payload_json,
              presented.run_id AS latest_run_id,
              presented.status AS latest_run_status,
              presented.requested_at AS latest_run_requested_at,
              json_extract(presented.payload_json, '$.startedAt') AS latest_run_started_at,
              presented.completed_at AS latest_run_completed_at,
              EXISTS (
                SELECT 1 FROM orchestration_v2_projection_turn_items stop_request
                WHERE stop_request.thread_id = t.thread_id AND stop_request.run_id = presented.run_id
                  AND stop_request.type = 'run_interrupt_request'
              ) AS latest_run_stop_requested,
              ${isBackgroundWakeShellRun("presented")} AS latest_run_background_wake,
              active.run_id AS active_run_id,
              active.status AS active_run_status,
              (
                SELECT r.status
                -- Read active runs by status. Walking the ordinal index to skip this sort
                -- reads every run of a thread with none active.
                FROM orchestration_v2_projection_runs r
                  INDEXED BY orchestration_v2_projection_runs_thread_status_idx
                WHERE r.thread_id = t.thread_id
                  AND r.status IN ('starting', 'running', 'waiting')
                  AND NOT ${isSilentShellRun("r")}
                ORDER BY r.ordinal DESC, r.run_id DESC
                LIMIT 1
              ) AS activity_run_status,
              (
                -- Mirrors orchestrationV2RunWorkStartedAt.
                SELECT COALESCE(
                  json_extract(r.payload_json, '$.workStartedAt'),
                  json_extract(r.payload_json, '$.startedAt'),
                  r.requested_at
                )
                FROM orchestration_v2_projection_runs r
                  INDEXED BY orchestration_v2_projection_runs_thread_status_idx
                WHERE r.thread_id = t.thread_id
                  AND r.status IN ('starting', 'running', 'waiting')
                  AND NOT ${isSilentShellRun("r")}
                ORDER BY r.ordinal DESC, r.run_id DESC
                LIMIT 1
              ) AS activity_run_started_at,
              (
                SELECT json_extract(session.payload_json, '$.lastError')
                -- Keep bindings outermost: one provider instance can hold every session.
                FROM orchestration_v2_projection_provider_session_bindings binding
                CROSS JOIN orchestration_v2_projection_provider_sessions session
                  ON session.provider_session_id = binding.provider_session_id
                WHERE binding.thread_id = t.thread_id
                  AND session.provider_instance_id = t.provider_instance_id
                ORDER BY session.updated_at DESC, session.provider_session_id DESC
                LIMIT 1
              ) AS last_error,
              (
                SELECT item.payload_json
                FROM orchestration_v2_projection_turn_items item
                WHERE presented.status = 'failed'
                  AND item.thread_id = t.thread_id
                  AND item.run_id = presented.run_id
                  AND item.type = 'error' AND item.status = 'failed'
                  AND item.node_id IS json_extract(presented.payload_json, '$.rootNodeId')
                ORDER BY item.updated_at DESC, item.ordinal DESC, item.turn_item_id DESC
                LIMIT 1
              ) AS terminal_failure_payload_json,
              blocked.run_id AS blocking_run_id,
              blocked.requested_at AS blocking_run_requested_at,
              json_extract(blocked.payload_json, '$.startedAt') AS blocking_run_started_at,
              blocked.completed_at AS blocking_run_completed_at,
              EXISTS (
                SELECT 1 FROM orchestration_v2_projection_turn_items stop_request
                WHERE stop_request.thread_id = t.thread_id AND stop_request.run_id = blocked.run_id
                  AND stop_request.type = 'run_interrupt_request'
              ) AS blocking_run_stop_requested,
              ${isBackgroundWakeShellRun("blocked")} AS blocking_run_background_wake,
              (
                SELECT item.payload_json
                FROM orchestration_v2_projection_turn_items item
                WHERE item.thread_id = t.thread_id
                  AND item.run_id = blocked.run_id
                  AND item.type = 'error' AND item.status = 'failed'
                  AND item.node_id IS json_extract(blocked.payload_json, '$.rootNodeId')
                ORDER BY item.updated_at DESC, item.ordinal DESC, item.turn_item_id DESC
                LIMIT 1
              ) AS blocking_failure_payload_json,
              (
                SELECT request.payload_json
                FROM orchestration_v2_projection_runtime_requests request
                WHERE request.thread_id = t.thread_id
                  AND request.status = 'pending'
                ORDER BY (request.kind = 'user_input') ASC,
                  request.created_at DESC, request.runtime_request_id DESC
                LIMIT 1
              ) AS pending_request_payload_json,
              (
                SELECT message.updated_at
                FROM orchestration_v2_projection_messages message
                WHERE message.thread_id = t.thread_id
                  AND message.role = 'user'
                  AND NOT ${isIdleCompactionMessage("message")}
                ORDER BY message.updated_at DESC, message.message_id DESC
                LIMIT 1
              ) AS latest_user_message_at,
              (
                SELECT message.updated_at
                FROM orchestration_v2_projection_messages message
                WHERE message.thread_id = t.thread_id
                  AND message.role = 'user'
                  AND json_extract(message.payload_json, '$.createdBy') = 'user'
                  AND NOT ${isIdleCompactionMessage("message")}
                ORDER BY message.updated_at DESC, message.message_id DESC
                LIMIT 1
              ) AS latest_user_authored_message_at
            FROM orchestration_v2_projection_threads t
            LEFT JOIN orchestration_v2_projection_runs active ON active.run_id = (
              SELECT r.run_id
              FROM orchestration_v2_projection_runs r
                INDEXED BY orchestration_v2_projection_runs_thread_status_idx
              WHERE r.thread_id = t.thread_id
                AND r.status IN ('starting', 'running')
                AND NOT ${isSilentShellRun("r")}
              ORDER BY r.ordinal DESC, r.run_id DESC
              LIMIT 1
            )
            LEFT JOIN orchestration_v2_projection_runs presented
              ON presented.run_id = ${presentedShellRunId(sql.literal("t.thread_id"))}
            LEFT JOIN orchestration_v2_projection_runs blocked ON blocked.run_id = (
              SELECT candidate.run_id
              FROM orchestration_v2_projection_runs candidate
              WHERE candidate.thread_id = t.thread_id
                AND candidate.status <> 'queued'
                AND NOT (
                  candidate.status = 'cancelled'
                  AND json_extract(candidate.payload_json, '$.startedAt') IS NULL
                )
              -- latestExecutedRun: the run that ended last (runRanAfter).
              ORDER BY candidate.completed_at IS NULL DESC, candidate.completed_at DESC,
                candidate.ordinal DESC, candidate.run_id DESC
              LIMIT 1
            ) AND blocked.status = 'failed'
            WHERE t.deleted_at IS NULL${
            listedOnly
              ? sql` AND json_extract(t.payload_json, '$.lineage.relationshipToParent') IS NOT 'subagent'`
              : sql``
          }${threadId === undefined ? sql`` : sql` AND t.thread_id = ${threadId}`}${
            location === "active"
              ? sql` AND t.archived_at IS NULL`
              : location === "archive"
                ? sql` AND t.archived_at IS NOT NULL`
                : sql``
          }${
            familyOf === undefined
              ? sql``
              : sql` AND CASE WHEN json_valid(t.payload_json)
                    THEN json_extract(t.payload_json, '$.lineage.rootThreadId') END = (
                    SELECT json_extract(member.payload_json, '$.lineage.rootThreadId')
                    FROM orchestration_v2_projection_threads member
                    WHERE member.thread_id = ${familyOf}
                  )`
          }${threadIds === undefined ? sql`` : sql` AND t.thread_id IN (SELECT value FROM json_each(${encodeIdList(threadIds)}))`}
            ORDER BY t.updated_at ASC, t.thread_id ASC
          `;

  const selectShellItemCounts = (threadIds: ReadonlyArray<ThreadId>) =>
    sql<ShellItemCountRow>`
        -- Only the thread's hidden runs are visited, so settled history costs nothing here.
        SELECT totals.thread_id,
          totals.item_count - COALESCE((
            SELECT SUM(CASE WHEN r.status = 'rolled_back' THEN counts.item_count ELSE (
              SELECT COUNT(*)
              FROM orchestration_v2_projection_turn_items held
              INDEXED BY orchestration_v2_projection_turn_items_queued_input_idx
              WHERE held.run_id = counts.run_key
                AND held.type = 'user_message'
                AND json_valid(held.payload_json)
                AND json_extract(held.payload_json, '$.inputIntent') = 'queued_turn'
                -- A started run delivered its queued input; only held rows load the run's payload.
                AND NOT EXISTS (
                  SELECT 1 FROM orchestration_v2_projection_runs AS started
                  WHERE started.run_id = held.run_id
                    AND started.status <> 'queued'
                    AND json_extract(started.payload_json, '$.startedAt') IS NOT NULL
                )
            ) END)
            FROM orchestration_v2_projection_runs r
              INDEXED BY orchestration_v2_projection_runs_hidden_items_idx
            JOIN orchestration_v2_projection_turn_item_counts counts
              ON counts.thread_id = r.thread_id AND counts.run_key = r.run_id
            WHERE r.thread_id = totals.thread_id
              AND r.status IN ('rolled_back', 'queued', 'cancelled')
          ), 0) AS item_count
        FROM orchestration_v2_projection_thread_item_counts totals
        WHERE totals.thread_id IN (SELECT value FROM json_each(${encodeIdList(threadIds)}))
      `;

  const selectShellProviderThreadRows = (threadIds?: ReadonlyArray<ThreadId>) =>
    threadIds === undefined
      ? sql<PayloadRow & { readonly thread_id: string }>`
            SELECT thread_id, payload_json
            FROM orchestration_v2_projection_provider_threads
            WHERE thread_id IS NOT NULL
          `
      : sql<PayloadRow & { readonly thread_id: string }>`
            SELECT thread_id, payload_json
            FROM orchestration_v2_projection_provider_threads
            WHERE thread_id IN (SELECT value FROM json_each(${encodeIdList(threadIds)}))
          `;

  const selectShellPendingTurnItemRows = (
    threadIds?: ReadonlyArray<ThreadId>,
    activeRunIds: ReadonlyArray<string> = [],
  ) => sql<ShellPendingTurnItemRow>`
      SELECT i.thread_id, i.payload_json, p.provider_instance_id AS owning_provider_instance_id
      FROM orchestration_v2_projection_turn_items i
        INDEXED BY orchestration_v2_projection_turn_items_shell_pending_idx
      LEFT JOIN orchestration_v2_projection_provider_threads p
        ON p.provider_thread_id = i.provider_thread_id
      LEFT JOIN orchestration_v2_projection_runs r
        ON r.run_id = i.run_id
      WHERE i.type IN ('command_execution', 'dynamic_tool', 'subagent')
        AND i.status NOT IN ('completed', 'interrupted', 'failed', 'cancelled')
        AND (i.run_id IS NULL OR r.status <> 'rolled_back')
        ${threadIds === undefined ? sql`` : sql`AND i.thread_id IN (SELECT value FROM json_each(${encodeIdList(threadIds)}))`}
      ${
      activeRunIds.length === 0
        ? sql``
        : sql`
        -- Preserve the pending-item partial index; read other work only from running runs.
        UNION ALL
        SELECT i.thread_id, i.payload_json, NULL AS owning_provider_instance_id
        FROM orchestration_v2_projection_turn_items i
        WHERE i.run_id IN (SELECT value FROM json_each(${encodeIdList(activeRunIds)}))
          AND i.type IN ('file_change', 'file_search', 'web_search', 'compaction')
          AND i.status IN ('running', 'waiting')
      `
    }
    `;

  const shellItemCountMap = (rows: ReadonlyArray<ShellItemCountRow>) =>
    new Map(
      rows.map(
        (row) =>
          [
            ThreadId.make(row.thread_id),
            row.item_count,
          ] as const,
      ),
    );

  const pendingBackgroundDataByThreadId = Effect.fn(
    "ProjectionStore.pendingBackgroundDataByThreadId",
  )(function* (input: {
    readonly providerThreadRows: ReadonlyArray<PayloadRow & { readonly thread_id: string }>;
    readonly pendingTurnItemRows: ReadonlyArray<ShellPendingTurnItemRow>;
  }) {
    const providerThreadsByThreadId = new Map<
      ThreadId,
      Array<OrchestrationV2ThreadProjection["providerThreads"][number]>
    >();
    for (const row of input.providerThreadRows) {
      const providerThread = yield* decodeProviderThreadPayload(row.payload_json);
      const threadId =
        row.thread_id.length > 0 ? ThreadId.make(row.thread_id) : providerThread.appThreadId;
      if (threadId === null) {
        continue;
      }
      const existing = providerThreadsByThreadId.get(threadId) ?? [];
      existing.push(providerThread);
      providerThreadsByThreadId.set(threadId, existing);
    }

    const pendingTurnItemsByThreadId = new Map<ThreadId, Array<OrchestrationV2TurnItem>>();
    for (const row of input.pendingTurnItemRows) {
      const turnItem = {
        ...(yield* decodeTurnItemPayload(row.payload_json)),
        ...(row.owning_provider_instance_id === null
          ? {}
          : {
              owningProviderInstanceId: ProviderInstanceId.make(row.owning_provider_instance_id),
            }),
      };
      const threadId = ThreadId.make(row.thread_id);
      const existing = pendingTurnItemsByThreadId.get(threadId) ?? [];
      existing.push(turnItem);
      pendingTurnItemsByThreadId.set(threadId, existing);
    }

    return { providerThreadsByThreadId, pendingTurnItemsByThreadId };
  });

  const shellThreadStateFromRow =
    /* Runs once per shell row; the enclosing snapshot or thread read owns the span. */
    Effect.fnUntraced(function* (input: {
      readonly row: ShellThreadRow;
      readonly shellItemCountsByThreadId: ReadonlyMap<ThreadId, number>;
      readonly providerThreadsByThreadId: ReadonlyMap<
        ThreadId,
        ReadonlyArray<OrchestrationV2ThreadProjection["providerThreads"][number]>
      >;
      readonly pendingTurnItemsByThreadId: ReadonlyMap<
        ThreadId,
        ReadonlyArray<OrchestrationV2TurnItem>
      >;
    }) {
      const {
        row,
        shellItemCountsByThreadId,
        providerThreadsByThreadId,
        pendingTurnItemsByThreadId,
      } = input;
      const thread = yield* decodeThreadPayload(row.payload_json);
      const latestUserAuthoredMessageAt =
        row.latest_user_authored_message_at === null
          ? null
          : DateTime.makeUnsafe(row.latest_user_authored_message_at);
      const pendingRuntimeRequest =
        row.pending_request_payload_json !== null
          ? pendingRuntimeRequestSummary(
              yield* decodeRuntimeRequestPayload(row.pending_request_payload_json),
            )
          : null;
      let terminalFailureItem =
        row.terminal_failure_payload_json === null
          ? null
          : yield* decodeTurnItemPayload(row.terminal_failure_payload_json);
      let latestRunId = row.latest_run_id === null ? null : RunId.make(row.latest_run_id);
      let latestRunStatus = shellStatusFromStoredRunStatus(row.latest_run_status);
      let latestRunRequestedAt =
        row.latest_run_requested_at === null
          ? null
          : DateTime.makeUnsafe(row.latest_run_requested_at);
      let latestRunStartedAt =
        row.latest_run_started_at === null
          ? null
          : DateTime.makeUnsafe(row.latest_run_started_at);
      let latestRunCompletedAt =
        row.latest_run_completed_at === null
          ? null
          : DateTime.makeUnsafe(row.latest_run_completed_at);
      let latestRunStopRequested = row.latest_run_stop_requested === 1;
      let latestRunBackgroundWake = row.latest_run_background_wake === 1;
      if (row.blocking_run_id !== null && row.blocking_failure_payload_json !== null) {
        const blockingFailure = yield* decodeTurnItemPayload(
          row.blocking_failure_payload_json,
        ).pipe(Effect.orElseSucceed(() => null));
        const blocksQueue =
          threadErrorSummary(
            blockingFailure?.type === "error" ? blockingFailure.failure : null,
            row.last_error,
          ).lastErrorClass === "usage_limit";
        if (blocksQueue && blockingFailure !== null) {
          terminalFailureItem = blockingFailure;
          latestRunId = RunId.make(row.blocking_run_id);
          latestRunStopRequested = row.blocking_run_stop_requested === 1;
          latestRunBackgroundWake = row.blocking_run_background_wake === 1;
          latestRunStatus = "failed";
          latestRunRequestedAt =
            row.blocking_run_requested_at === null
              ? null
              : DateTime.makeUnsafe(row.blocking_run_requested_at);
          latestRunStartedAt =
            row.blocking_run_started_at === null
              ? null
              : DateTime.makeUnsafe(row.blocking_run_started_at);
          latestRunCompletedAt =
            row.blocking_run_completed_at === null
              ? null
              : DateTime.makeUnsafe(row.blocking_run_completed_at);
        }
      }
      const pendingBackgroundTasks = [
        ...derivePendingBackgroundWork({
          latestRun:
            latestRunId === null || latestRunStatus === "idle"
              ? null
              : {
                  id: latestRunId,
                  ordinal: 0,
                  status: latestRunStatus,
                },
          providerThreads: providerThreadsByThreadId.get(thread.id) ?? [],
          turnItems: pendingTurnItemsByThreadId.get(thread.id) ?? [],
          activeProviderThreadId: thread.activeProviderThreadId,
          hasActiveRun: row.active_run_id !== null,
        }),
      ];
      return {
        thread,
        latestRunId,
        latestRunStatus,
        latestRunRequestedAt,
        latestRunStartedAt,
        latestRunCompletedAt,
        latestRunStopRequested,
        latestRunBackgroundWake,
        activeRunId: row.active_run_id === null ? null : RunId.make(row.active_run_id),
        activityRunStartedAt:
          row.activity_run_started_at === null
            ? null
            : DateTime.makeUnsafe(row.activity_run_started_at),
        activityRunStatus:
          row.activity_run_status === "starting" ||
          row.activity_run_status === "running" ||
          row.activity_run_status === "waiting"
            ? row.activity_run_status
            : null,
        ...threadErrorSummary(
          terminalFailureItem?.type === "error" ? terminalFailureItem.failure : null,
          row.last_error,
        ),
        pendingRuntimeRequest,
        latestUserMessageAt:
          row.latest_user_message_at === null
            ? null
            : DateTime.makeUnsafe(row.latest_user_message_at),
        latestUserAuthoredMessageAt,
        pendingBackgroundTasks,
        providerInstanceHistory: providerInstanceHistoryForShell({
          threadId: thread.id,
          providerThreads: providerThreadsByThreadId.get(thread.id) ?? [],
        }),
        goal: activeProviderGoalForShell(
          providerThreadsByThreadId.get(thread.id) ?? [],
          thread.activeProviderThreadId,
        ),
        itemCount: shellItemCountsByThreadId.get(thread.id) ?? 0,
        updatedAt: thread.updatedAt,
      } satisfies ShellThreadState;
    });

  const shellSnapshotReadError = (cause: unknown) =>
    new ProjectionStoreReadError({ threadId: ThreadId.make("thread:shell"), cause });

  const readShellSnapshotRows = Effect.fn("ProjectionStore.readShellSnapshotRows")(function* (
    options: ShellSnapshotOptions | undefined,
  ) {
    const threadRows = yield* selectShellThreadRows(undefined, options);
    const threadIds = threadRows.map((row) => ThreadId.make(row.thread_id));
    const readForThreadIds = <A>(
      read: (ids: ReadonlyArray<ThreadId>) => Effect.Effect<ReadonlyArray<A>, unknown>,
    ) => (threadIds.length === 0 ? Effect.succeed([] as ReadonlyArray<A>) : read(threadIds));
    const [
      shellItemCountRows,
      sequenceRows,
      providerThreadRows,
      pendingTurnItemRows,
    ] = yield* Effect.all([
      readForThreadIds(selectShellItemCounts),
      sql<{ readonly snapshot_sequence: number | null }>`
        SELECT MAX(sequence) AS snapshot_sequence
        FROM orchestration_events
      `,
      readForThreadIds(selectShellProviderThreadRows),
      readForThreadIds((ids) =>
        selectShellPendingTurnItemRows(
          ids,
          threadRows.flatMap((row) =>
            row.active_run_id !== null && row.active_run_status === "running"
              ? [row.active_run_id]
              : [],
          ),
        ),
      ),
    ]);
    return {
      threadRows,
      shellItemCountRows,
      sequenceRows,
      providerThreadRows,
      pendingTurnItemRows,
    };
  });

  const decodeShellSnapshot = Effect.fn("ProjectionStore.decodeShellSnapshot")(function* ({
    threadRows,
    shellItemCountRows,
    sequenceRows,
    providerThreadRows,
    pendingTurnItemRows,
  }: Effect.Success<ReturnType<typeof readShellSnapshotRows>>) {
    const shellItemCountsByThreadId = shellItemCountMap(shellItemCountRows);
    const { providerThreadsByThreadId, pendingTurnItemsByThreadId } =
      yield* pendingBackgroundDataByThreadId({ providerThreadRows, pendingTurnItemRows });
    const states = yield* Effect.forEach(threadRows, (row) =>
      shellThreadStateFromRow({
        row,
        shellItemCountsByThreadId,
        providerThreadsByThreadId,
        pendingTurnItemsByThreadId,
      }),
    );

    const shells = states.map((state) =>
      shellFromState({ state, visibleItemCount: state.itemCount }),
    );

    return {
      schemaVersion: ORCHESTRATION_V2_PROJECTION_SCHEMA_VERSION,
      snapshotSequence: sequenceRows[0]?.snapshot_sequence ?? 0,
      threads: shells.filter((thread) => thread.archivedAt === null),
      archivedThreads: shells.filter((thread) => thread.archivedAt !== null),
    };
  }, Effect.mapError(shellSnapshotReadError));

  const readShellSnapshot: ProjectionStoreV2Shape["readShellSnapshot"] = (options) =>
    readShellSnapshotRows(options).pipe(
      Effect.mapError(shellSnapshotReadError),
      Effect.map(decodeShellSnapshot),
    );

  const getShellSnapshot: ProjectionStoreV2Shape["getShellSnapshot"] = (options) =>
    sql
      .withTransaction(readShellSnapshotRows(options))
      .pipe(Effect.mapError(shellSnapshotReadError), Effect.flatMap(decodeShellSnapshot));

  const listActiveSubagentThreadIds = Effect.fn("ProjectionStore.listActiveSubagentThreadIds")(
    function* () {
      const rows = yield* sql<{ readonly thread_id: string }>`
        SELECT thread_id
        FROM orchestration_v2_projection_threads
        WHERE deleted_at IS NULL
          AND archived_at IS NULL
          AND json_extract(payload_json, '$.lineage.relationshipToParent') = 'subagent'
      `;
      return rows.map((row) => ThreadId.make(row.thread_id));
    },
    Effect.mapError(shellSnapshotReadError),
  );

  const countThreads = Effect.fn("ProjectionStore.countThreads")(function* () {
    const rows = yield* sql<{ readonly count: number }>`
        SELECT COUNT(*) AS count FROM orchestration_v2_projection_threads WHERE deleted_at IS NULL
      `;
    return rows[0]?.count ?? 0;
  }, Effect.mapError(shellSnapshotReadError));

  const listActiveThreads = Effect.fn("ProjectionStore.listActiveThreads")(function* () {
    const rows = yield* sql<{
      readonly thread_id: string;
      readonly title: string;
      readonly updated_at: string;
      readonly relationship_to_parent: string | null;
      readonly parent_thread_id: string | null;
      readonly root_thread_id: string;
    }>`
        SELECT
          t.thread_id,
          t.title,
          t.updated_at,
          json_extract(t.payload_json, '$.lineage.relationshipToParent') AS relationship_to_parent,
          json_extract(t.payload_json, '$.lineage.parentThreadId') AS parent_thread_id,
          json_extract(t.payload_json, '$.lineage.rootThreadId') AS root_thread_id
        FROM orchestration_v2_projection_threads t
        WHERE t.deleted_at IS NULL
          AND t.archived_at IS NULL
      `;
    return rows.map((row): ActiveThreadListEntry => ({
      id: ThreadId.make(row.thread_id),
      title: row.title,
      lineage: shellIndexLineage(row),
      updatedAt: DateTime.makeUnsafe(row.updated_at),
    }));
  }, Effect.mapError(shellSnapshotReadError));

  const getThreadLinkMetadata = Effect.fn("ProjectionStore.getThreadLinkMetadata")(function* (
    threadIds: ReadonlyArray<ThreadId>,
  ) {
    if (threadIds.length === 0) return {};
    const rows = yield* sql<{
      readonly thread_id: ThreadId;
      readonly title: string;
    }>`
        SELECT thread_id, title
        FROM orchestration_v2_projection_threads
        WHERE deleted_at IS NULL AND thread_id IN ${sql.in(threadIds)}
      `;
    return Object.fromEntries(
      rows.map((row) => [row.thread_id, { title: row.title }]),
    );
  }, Effect.mapError(shellSnapshotReadError));

  const getThreadTitles = Effect.fn("ProjectionStore.getThreadTitles")(function* (
    threadIds: ReadonlyArray<ThreadId>,
  ) {
    if (threadIds.length === 0) return {};
    const rows = yield* sql<{ readonly thread_id: ThreadId; readonly title: string }>`
        SELECT thread_id, title
        FROM orchestration_v2_projection_threads
        WHERE deleted_at IS NULL AND thread_id IN ${sql.in(threadIds)}
      `;
    return Object.fromEntries(rows.map((row) => [row.thread_id, row.title]));
  }, Effect.mapError(shellSnapshotReadError));

  const getThreadShell: ProjectionStoreV2Shape["getThreadShell"] = (threadId) =>
    sql
      .withTransaction(
        Effect.gen(function* () {
          const row = (yield* selectShellThreadRows(threadId))[0];
          if (row === undefined) {
            return null;
          }
          const threadIds = [threadId];
          const [shellItemCountRows, providerThreadRows, pendingTurnItemRows] =
            yield* Effect.all([
              selectShellItemCounts(threadIds),
              selectShellProviderThreadRows(threadIds),
              selectShellPendingTurnItemRows(
                threadIds,
                row.active_run_id !== null && row.active_run_status === "running"
                  ? [row.active_run_id]
                  : [],
              ),
            ]);
          const shellItemCountsByThreadId = shellItemCountMap(shellItemCountRows);
          const { providerThreadsByThreadId, pendingTurnItemsByThreadId } =
            yield* pendingBackgroundDataByThreadId({ providerThreadRows, pendingTurnItemRows });
          const state = yield* shellThreadStateFromRow({
            row,
            shellItemCountsByThreadId,
            providerThreadsByThreadId,
            pendingTurnItemsByThreadId,
          });
          return shellFromState({ state, visibleItemCount: state.itemCount });
        }),
      )
      .pipe(Effect.mapError((cause) => new ProjectionStoreReadError({ threadId, cause })));
  return {
    isBackgroundWakeShellRun,
    selectShellThreadRows,
    selectShellItemCounts,
    selectShellProviderThreadRows,
    selectShellPendingTurnItemRows,
    shellItemCountMap,
    pendingBackgroundDataByThreadId,
    shellThreadStateFromRow,
    shellSnapshotReadError,
    readShellSnapshotRows,
    decodeShellSnapshot,
    readShellSnapshot,
    getShellSnapshot,
    listActiveSubagentThreadIds,
    countThreads,
    listActiveThreads,
    getThreadLinkMetadata,
    getThreadTitles,
    getThreadShell,
  };
};

export type ThreadShellReads = ReturnType<typeof makeThreadShellReads>;
