import { tagPattern, type FoundRepo } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { repoTypes } from "./repoTypes.ts";

const drivers = Object.values(repoTypes);

/**
 * The repo folder `name` (at `path`, written `localPath` as the user would)
 * would be added as, or why it can't be. Its name becomes the slug, and its
 * type is the first repo type that recognizes it; when none does, it says
 * why (the one type's reason, while there's only one).
 */
export const inspectRepoFolder = (
  name: string,
  path: string,
  localPath: string,
): Effect.Effect<FoundRepo> =>
  Effect.gen(function* () {
    if (!tagPattern.test(name))
      return {
        name,
        repo: null,
        problem:
          "Its name can't be a slug: use only letters, numbers, underscores and hyphens.",
      };

    const problems: Array<string> = [];
    for (const driver of drivers) {
      const recognized = yield* Effect.result(driver.recognize(path));
      if (recognized._tag === "Success")
        return {
          name,
          repo: {
            slug: name,
            localPath,
            remoteUrl: recognized.success.remoteUrl,
            type: driver.type,
            tags: [],
            setupCommand: "",
          },
          problem: null,
        };
      problems.push(recognized.failure.message);
    }

    return {
      name,
      repo: null,
      problem:
        problems.length === 1
          ? (problems[0] ?? null)
          : `It isn't a ${drivers.map((d) => d.label).join(" or ")} checkout.`,
    };
  });
