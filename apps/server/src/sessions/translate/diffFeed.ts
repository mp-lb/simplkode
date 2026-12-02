import type { FeedEvent, FeedState } from "@mp-lb/simplcode-sessions";

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * The events that turn `previous` into `next` for a watching client: a
 * snapshot first, then only the turn items that changed and whichever other
 * parts did.
 */
export const diffFeed = (
  previous: FeedState | null,
  next: FeedState,
): FeedEvent[] => {
  if (previous === null) return [{ type: "snapshot", state: next }];

  const events: FeedEvent[] = [];
  const before = new Map(
    previous.visibleTurnItems.map((row) => [row.item.id, row]),
  );
  const upserted = next.visibleTurnItems.filter(
    (row) => !same(before.get(row.item.id), row),
  );
  const kept = new Set(next.visibleTurnItems.map((row) => row.item.id));
  const removed = [...before.keys()].filter((id) => !kept.has(id));
  if (upserted.length > 0 || removed.length > 0)
    events.push({ type: "items", upserted, removed });

  const { runs, attempts, nodes, plans } = next;
  if (
    !same(
      [previous.runs, previous.attempts, previous.nodes, previous.plans],
      [runs, attempts, nodes, plans],
    )
  )
    events.push({ type: "structure", runs, attempts, nodes, plans });

  if (!same(previous.attachmentUrls, next.attachmentUrls))
    events.push({
      type: "attachmentUrls",
      attachmentUrls: next.attachmentUrls,
    });

  return events;
};
