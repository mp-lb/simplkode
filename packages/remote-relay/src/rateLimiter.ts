/**
 * Counts calls per second: `allow()` is false once there are more than
 * `perSecond`, and `waitMs()` is how long until the next second starts.
 */
export const rateLimiter = (perSecond: number) => {
  let windowStart = Date.now();
  let inWindow = 0;

  return {
    allow: () => {
      const now = Date.now();

      if (now - windowStart >= 1000) {
        windowStart = now;
        inWindow = 0;
      }

      return ++inWindow <= perSecond;
    },
    waitMs: () => Math.max(0, windowStart + 1000 - Date.now()),
  };
};
