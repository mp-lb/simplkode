/** How many of the newest sessions count towards what's recent. */
const RECENT_SESSIONS = 50

/** How many recent names to give. */
export const RECENT_LIMIT = 3

/**
 * How much each older session counts, compared with the one after it: a
 * use half as much about 7 sessions back, and very little by the 50th.
 */
const DECAY = 0.9

/** A session's start, and the names it was started with, such as its tags. */
export interface RecentUse {
  readonly createdAt: string
  readonly names: ReadonlyArray<string>
}

/**
 * The names used most, and most lately, by the newest sessions (frecency):
 * each use counts less the older its session is, ties going to the one
 * used last. Gives at most `RECENT_LIMIT`.
 */
export function rankRecent(uses: ReadonlyArray<RecentUse>): string[] {
  const newest = [...uses]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, RECENT_SESSIONS)

  // Map keeps the order names were first seen: newest first, for ties.
  const scores = new Map<string, number>()

  newest.forEach((use, age) => {
    for (const name of new Set(use.names)) {
      scores.set(name, (scores.get(name) ?? 0) + DECAY ** age)
    }
  })

  return [...scores]
    .sort(([, a], [, b]) => b - a)
    .slice(0, RECENT_LIMIT)
    .map(([name]) => name)
}
