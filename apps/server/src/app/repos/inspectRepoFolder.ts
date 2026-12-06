import {
  repoTypeTraits,
  tagPattern,
  type FoundRepo,
  type RepoType,
} from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { readRepoConfig } from "./readRepoConfig.ts";
import { repoTypes } from "./repoTypes.ts";

const drivers = Object.values(repoTypes).flatMap((driver) =>
  driver.recognize ? [{ type: driver.type, recognize: driver.recognize }] : [],
);

/**
 * The repo folder `name` (at `path`, written `localPath` as the user would)
 * would be added as, or why it can't be. Reads `<path>/.simplcode/config.yaml`
 * if present for its slug, type, remote and emoji (the emoji is copied so
 * the repo list can show it), leaving description, tags and setupCommand
 * empty in the app so the repo file stays authoritative until overridden;
 * otherwise
 * its name becomes the slug and the first recognizing repo type supplies its
 * type and remote.
 */
export const inspectRepoFolder = (
  name: string,
  path: string,
  localPath: string,
): Effect.Effect<FoundRepo> =>
  Effect.gen(function* () {
    const configStatus = yield* readRepoConfig(path);
    const fileConfig =
      configStatus._tag === "loaded" ? configStatus.config : null;
    const slug = fileConfig?.slug ?? name;

    if (!tagPattern.test(slug))
      return {
        name,
        repo: null,
        problem:
          "Its name can't be a slug: use only letters, numbers, underscores and hyphens.",
      };

    if (fileConfig?.type !== undefined) {
      const type: RepoType = fileConfig.type;
      const traits = repoTypeTraits[type];
      let remote: string | null = null;
      if (traits.remote) {
        if (fileConfig.remote !== undefined) {
          remote = fileConfig.remote;
        } else {
          const driver = repoTypes[type];
          if (driver.recognize) {
            const recognized = yield* Effect.result(driver.recognize(path));
            if (recognized._tag === "Success")
              remote = recognized.success.remote;
          }
        }
      }
      const problem = repoTypes[type].remoteProblem(remote);
      if (problem !== null)
        return { name, repo: null, problem };
      return {
        name,
        repo: {
          slug,
          localPath,
          remote,
          type,
          emoji: fileConfig?.emoji ?? "",
          description: "",
          tags: [],
          setupCommand: "",
        },
        problem: null,
      };
    }

    const problems: Array<string> = [];
    for (const driver of drivers) {
      const recognized = yield* Effect.result(driver.recognize(path));
      if (recognized._tag === "Success") {
        const remote =
          fileConfig?.remote !== undefined
            ? fileConfig.remote
            : recognized.success.remote;
        const problem = repoTypes[driver.type].remoteProblem(remote);
        if (problem !== null)
          return { name, repo: null, problem };
        return {
          name,
          repo: {
            slug,
            localPath,
            remote,
            type: driver.type,
            emoji: fileConfig?.emoji ?? "",
            description: "",
            tags: [],
            setupCommand: "",
          },
          problem: null,
        };
      }
      problems.push(recognized.failure.message);
    }

    return {
      name,
      repo: null,
      problem:
        problems.length === 1
          ? (problems[0] ?? null)
          : `It isn't a ${drivers.map((d) => repoTypeTraits[d.type].label).join(" or ")} checkout.`,
    };
  });
