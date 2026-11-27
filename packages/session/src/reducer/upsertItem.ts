import type { SessionItem } from "../schemas/sessionItemSchema";

/** Replaces the item with the same id, or appends it. */
export const upsertItem = (
  items: SessionItem[],
  item: SessionItem,
): SessionItem[] => {
  const index = items.findIndex((existing) => existing.id === item.id);
  if (index === -1) return [...items, item];
  return items.map((existing, i) => (i === index ? item : existing));
};
