import type {
  ProjectedTurnItem,
  ThreadProjection,
} from "@mp-lb/simplcode-contracts";
import {
  createTurnItemVisibility,
} from "@mp-lb/simplcode-shared/engineTimeline";

export function activeLocalTurnItems(
  projection: ThreadProjection,
): Array<ProjectedTurnItem> {
  const isVisible = createTurnItemVisibility({
    runs: projection.runs,
    attempts: projection.attempts,
    items: projection.turnItems,
  });
  return projection.turnItems.filter(isVisible).map((item, position) => ({
    position,
    visibility: "local" as const,
    sourceThreadId: item.threadId,
    sourceItemId: item.id,
    item,
  }));
}

function localVisibleTurnItems(
  projection: ThreadProjection,
): Array<ProjectedTurnItem> {
  return activeLocalTurnItems(projection);
}

export function withLocalVisibleTurnItems(
  projection: ThreadProjection,
): ThreadProjection {
  return {
    ...projection,
    visibleTurnItems: localVisibleTurnItems(projection),
  };
}
