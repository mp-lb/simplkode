/** Replaces the entry with the same id, or adds it at the start or end. */
export const upsertById = <T extends { id: string }>(
  list: T[],
  entry: T,
  addTo: "start" | "end"
): T[] => {
  if (!list.some((existing) => existing.id === entry.id))
    return addTo === "start" ? [entry, ...list] : [...list, entry]
  return list.map((existing) => (existing.id === entry.id ? entry : existing))
}
