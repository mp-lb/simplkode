import { SessionId } from "@mp-lb/simplcode-sessions";
import * as Rpc from "effect/rpc/Rpc";
import * as RpcGroup from "effect/rpc/RpcGroup";
import * as Schema from "effect/Schema";
import { SessionLabels } from "./SessionLabels.ts";
import { UtcTimestamp } from "./UtcTimestamp.ts";

/**
 * The desktop app's own calls, beside the sessions interface. They keep what
 * the app knows about sessions that the sessions themselves don't need to.
 */
export const AppRpcs = RpcGroup.make(
  /** Every session's labels, re-sent whenever any change. Unlabelled sessions are left out. */
  Rpc.make("labels", {
    success: Schema.Array(SessionLabels),
    stream: true,
  }),
  /** Snoozes a session until `until`, which also unsettles it. Null wakes it. */
  Rpc.make("snooze", {
    payload: { id: SessionId, until: Schema.NullOr(UtcTimestamp) },
  }),
  /** Settles or unsettles a session. Settling also wakes it. */
  Rpc.make("settle", {
    payload: { id: SessionId, settled: Schema.Boolean },
  }),
);
