import type { GitRepoResult } from "@mp-lb/simplcode-app";
import { syncBranch } from "@mp-lb/simplcode-git";
import * as Effect from "effect/Effect";
import type { GitPlace } from "./GitPlace.ts";
import { placeResult } from "./placeResult.ts";

/** Syncs a place's branch; Git's failures come back as a `failed` result. */
export const syncPlace = (
  place: GitPlace,
  publish: boolean,
): Effect.Effect<GitRepoResult> =>
  syncBranch(place.folder, { publish }).pipe(
    Effect.map((outcome) => placeResult(place, outcome)),
    Effect.catch((error) =>
      Effect.succeed(
        placeResult(place, {
          status: "failed",
          branch: null,
          message: error.message,
        }),
      ),
    ),
  );
