import type { GitRepoResult } from "@mp-lb/simplkode-app";
import { commitAll } from "@mp-lb/simplkode-git";
import * as Effect from "effect/Effect";
import type { GitPlace } from "./GitPlace.ts";
import { placeResult } from "./placeResult.ts";

/** Commits every change in a place; Git's failures come back as a `failed` result. */
export const commitPlace = (
  place: GitPlace,
  message: string,
): Effect.Effect<GitRepoResult> =>
  commitAll(place.folder, message).pipe(
    Effect.map((outcome) => placeResult(place, { ...outcome, branch: null })),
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
