/**
 * Where each of `TokenUsage`'s periods starts, as ISO 8601 timestamps in
 * UTC: local midnight today, and 6 and 29 days before it.
 */
export const usageWindows = (now: Date) => {
  const daysAgo = (days: number) =>
    new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - days,
    ).toISOString();
  return { today: daysAgo(0), week: daysAgo(6), month: daysAgo(29) };
};
