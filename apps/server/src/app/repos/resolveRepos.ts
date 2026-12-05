import type { Repo } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { resolveRepo } from "./resolveRepo.ts";

/** Resolves each repo in `repos` against its `<localPath>/.simplcode/config.yaml`. */
export const resolveRepos = (
  repos: ReadonlyArray<Repo>,
): Effect.Effect<ReadonlyArray<Repo>> =>
  Effect.forEach(repos, resolveRepo, { concurrency: 8 });
