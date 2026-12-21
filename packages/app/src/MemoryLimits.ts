import * as Schema from "effect/Schema";

const percent = Schema.Int.check(
  Schema.isBetween({ minimum: 1, maximum: 100 }),
);

/** Percentages of physical RAM on this computer. Each limit is off at 100%. */
export const MemoryLimits = Schema.Struct({
  throttle: percent,
  max: percent,
  pause: percent,
}).check(
  Schema.makeFilter(({ throttle, max }) =>
    throttle === 100 || throttle < max
      ? undefined
      : "Throttling must start below the hard limit.",
  ),
);
export type MemoryLimits = typeof MemoryLimits.Type;

export const DEFAULT_MEMORY_LIMITS: MemoryLimits = {
  throttle: 100,
  max: 100,
  pause: 100,
};
