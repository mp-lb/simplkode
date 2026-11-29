import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import {
  AppThreadJson as AppThreadJsonSchema,
  CheckpointJson as CheckpointJsonSchema,
  CheckpointScopeJson as CheckpointScopeJsonSchema,
  ContextHandoffJson as ContextHandoffJsonSchema,
  ContextTransferJson as ContextTransferJsonSchema,
  ConversationMessageJson as ConversationMessageJsonSchema,
  ExecutionNodeJson as ExecutionNodeJsonSchema,
  PlanArtifact as PlanArtifactSchema,
  ProviderSessionJson as ProviderSessionJsonSchema,
  ProviderThreadJson as ProviderThreadJsonSchema,
  ProviderTurnJson as ProviderTurnJsonSchema,
  RunAttemptJson as RunAttemptJsonSchema,
  RunJson as RunJsonSchema,
  RuntimeRequestJson as RuntimeRequestJsonSchema,
  SubagentJson as SubagentJsonSchema,
  TurnItemJson as TurnItemJsonSchema,
  ThreadId,
} from "@mp-lb/simplcode-contracts";
import { ProjectionStoreReadError } from "./projectionErrors.ts";

export const ORCHESTRATION_V2_PROJECTION_SCHEMA_VERSION = 2;

export type PayloadRow = {
  readonly payload_json: string;
};

export type ShellPendingTurnItemRow = PayloadRow & {
  readonly thread_id: string;
  readonly owning_provider_instance_id: string | null;
};

export type ShellThreadRow = {
  readonly thread_id: string;
  readonly payload_json: string;
  readonly latest_run_id: string | null;
  readonly latest_run_status: string | null;
  readonly latest_run_requested_at: string | null;
  readonly latest_run_started_at: string | null;
  readonly latest_run_completed_at: string | null;
  readonly latest_run_stop_requested: number;
  readonly latest_run_background_wake: number;
  readonly active_run_id: string | null;
  readonly active_run_status: string | null;
  readonly activity_run_status: string | null;
  readonly activity_run_started_at: string | null;
  readonly last_error: string | null;
  readonly terminal_failure_payload_json: string | null;
  readonly blocking_run_id: string | null;
  readonly blocking_run_requested_at: string | null;
  readonly blocking_run_started_at: string | null;
  readonly blocking_run_completed_at: string | null;
  readonly blocking_run_stop_requested: number;
  readonly blocking_run_background_wake: number;
  readonly blocking_failure_payload_json: string | null;
  readonly pending_request_payload_json: string | null;
  readonly latest_user_message_at: string | null;
  readonly latest_user_authored_message_at: string | null;
};

export type ShellItemCountRow = {
  readonly thread_id: string;
  readonly item_count: number;
};

export const encodeIdList = Schema.encodeSync(Schema.fromJsonString(Schema.Array(Schema.String)));

export const encodeThreadPayload = Schema.encodeEffect(
  Schema.fromJsonString(AppThreadJsonSchema),
);

export const encodeThreadUpdatedAt = Schema.encodeEffect(
  AppThreadJsonSchema.fields.updatedAt,
);

export const encodeRunPayload = Schema.encodeEffect(Schema.fromJsonString(RunJsonSchema));

export const encodeRestartCancelledBackgroundWork = Schema.encodeEffect(
  Schema.fromJsonString(RunJsonSchema.fields.restartCancelledBackgroundWork),
);

export const encodeRunOutput = Schema.encodeEffect(
  Schema.fromJsonString(RunJsonSchema.fields.output),
);

export const encodeRunAttemptPayload = Schema.encodeEffect(
  Schema.fromJsonString(RunAttemptJsonSchema),
);

export const encodeNodePayload = Schema.encodeEffect(
  Schema.fromJsonString(ExecutionNodeJsonSchema),
);

export const encodeSubagentPayload = Schema.encodeEffect(
  Schema.fromJsonString(SubagentJsonSchema),
);

export const encodeProviderSessionPayload = Schema.encodeEffect(
  Schema.fromJsonString(ProviderSessionJsonSchema),
);

export const encodeProviderThreadPayload = Schema.encodeEffect(
  Schema.fromJsonString(ProviderThreadJsonSchema),
);

export const encodeProviderTurnPayload = Schema.encodeEffect(
  Schema.fromJsonString(ProviderTurnJsonSchema),
);

export const encodeRuntimeRequestPayload = Schema.encodeEffect(
  Schema.fromJsonString(RuntimeRequestJsonSchema),
);

export const encodeMessagePayload = Schema.encodeEffect(
  Schema.fromJsonString(ConversationMessageJsonSchema),
);

export const encodePlanPayload = Schema.encodeEffect(
  Schema.fromJsonString(PlanArtifactSchema),
);

export const encodeTurnItemPayload = Schema.encodeEffect(
  Schema.fromJsonString(TurnItemJsonSchema),
);

// The codec every *Json payload schema uses for timestamps, so index columns match payload_json.
export const encodePayloadTimestamp = Schema.encodeEffect(Schema.DateTimeUtcFromString);

export const encodeCheckpointScopePayload = Schema.encodeEffect(
  Schema.fromJsonString(CheckpointScopeJsonSchema),
);

export const encodeCheckpointPayload = Schema.encodeEffect(
  Schema.fromJsonString(CheckpointJsonSchema),
);

export const encodeContextHandoffPayload = Schema.encodeEffect(
  Schema.fromJsonString(ContextHandoffJsonSchema),
);

export const encodeContextTransferPayload = Schema.encodeEffect(
  Schema.fromJsonString(ContextTransferJsonSchema),
);

export const decodeThreadPayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(AppThreadJsonSchema),
);

export const decodeRunPayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(RunJsonSchema),
);

export const decodeRunAttemptPayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(RunAttemptJsonSchema),
);

export const decodeNodePayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(ExecutionNodeJsonSchema),
);

export const decodeSubagentPayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(SubagentJsonSchema),
);

export const decodeProviderSessionPayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(ProviderSessionJsonSchema),
);

export const decodeProviderThreadPayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(ProviderThreadJsonSchema),
);

export const decodeProviderTurnPayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(ProviderTurnJsonSchema),
);

export const decodeRuntimeRequestPayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(RuntimeRequestJsonSchema),
);

export const decodeMessagePayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(ConversationMessageJsonSchema),
);

export const decodePlanJson = Schema.decodeUnknownEffect(
  Schema.fromJsonString(PlanArtifactSchema),
);

export const decodeTurnItemPayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(TurnItemJsonSchema),
);

export const decodeCheckpointScopePayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(CheckpointScopeJsonSchema),
);

export const decodeCheckpointPayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(CheckpointJsonSchema),
);

export const decodeContextHandoffPayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(ContextHandoffJsonSchema),
);

export const decodeContextTransferPayload = Schema.decodeUnknownEffect(
  Schema.fromJsonString(ContextTransferJsonSchema),
);

export function parseEncodedPayload(json: string): Record<string, unknown> {
  return JSON.parse(json) as Record<string, unknown>;
}

export function stringField(payload: Record<string, unknown>, field: string): string {
  const value = payload[field];
  return typeof value === "string" ? value : String(value);
}

export function nullableStringField(payload: Record<string, unknown>, field: string): string | null {
  const value = payload[field];
  if (value === null || value === undefined) {
    return null;
  }
  return typeof value === "string" ? value : String(value);
}

export function booleanInt(value: boolean): 0 | 1 {
  return value ? 1 : 0;
}

export const decodeRows =
  <A, E>(decode: (json: string) => Effect.Effect<A, E>, threadId: ThreadId) =>
  (rows: ReadonlyArray<PayloadRow>): Effect.Effect<Array<A>, ProjectionStoreReadError> =>
    Effect.forEach(rows, (row) => decode(row.payload_json)).pipe(
      Effect.mapError(
        (cause) =>
          new ProjectionStoreReadError({
            threadId,
            cause,
          }),
      ),
    );
