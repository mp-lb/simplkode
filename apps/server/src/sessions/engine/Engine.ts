import type * as Effect from "effect/Effect";
import type { makeEngine } from "./makeEngine.ts";

/** The engine as sessions see it. */
export type Engine = Effect.Success<typeof makeEngine>;
