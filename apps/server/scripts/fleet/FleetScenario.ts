// simplkode dev tool (not from T3 Code).
import type * as Effect from "effect/Effect";
import type * as Scope from "effect/Scope";
import type { Computer } from "./startComputer.ts";
import type { FaultyRelay } from "./faultyRelay.ts";

/** What a scenario gets: a fresh relay, and a fresh computer in the fleet. */
export interface Fleet {
  readonly relay: FaultyRelay;
  readonly computer: Computer;
  /** Another fresh computer on the account, with its own link. */
  readonly addComputer: Effect.Effect<Computer, never, Scope.Scope>;
  /** The computer's link to the relay. */
  readonly computerLink: Awaited<ReturnType<FaultyRelay["link"]>>;
  /** The account everything signs in to. */
  readonly account: string;
  /** Records a check; the scenario fails if any check does. */
  readonly check: (
    name: string,
    ok: boolean,
    detail?: unknown,
  ) => Effect.Effect<void>;
}

/**
 * One row of the fleet's failure table: a setup, something going wrong at
 * an awkward moment, and what must hold afterwards. A row without `run` is
 * planned: it describes what the stage named in `stage` must make pass.
 */
export interface FleetScenario {
  readonly name: string;
  readonly description: string;
  /** The fleet design's stage that makes this pass (planned rows). */
  readonly stage?: number;
  readonly run?: (fleet: Fleet) => Effect.Effect<void, unknown, Scope.Scope>;
}
