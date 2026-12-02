import { ProjectedTurnItem } from "@mp-lb/simplcode-contracts";
import * as Schema from "effect/Schema";
import { FeedState } from "./FeedState.ts";

/**
 * A change to a watched feed. The first event is always a `snapshot`.
 * - `items`: turn items added or changed (by `item.id`, in place), and the
 *   ids of items that left the window;
 * - `structure`: the runs, attempts, nodes and plans changed;
 * - `attachmentUrls`: the attachment URLs changed.
 */
export const FeedEvent = Schema.Union([
  Schema.Struct({ type: Schema.Literal("snapshot"), state: FeedState }),
  Schema.Struct({
    type: Schema.Literal("items"),
    upserted: Schema.Array(ProjectedTurnItem),
    removed: Schema.Array(Schema.String),
  }),
  Schema.Struct({
    type: Schema.Literal("structure"),
    runs: FeedState.fields.runs,
    attempts: FeedState.fields.attempts,
    nodes: FeedState.fields.nodes,
    plans: FeedState.fields.plans,
  }),
  Schema.Struct({
    type: Schema.Literal("attachmentUrls"),
    attachmentUrls: FeedState.fields.attachmentUrls,
  }),
]);
export type FeedEvent = typeof FeedEvent.Type;
