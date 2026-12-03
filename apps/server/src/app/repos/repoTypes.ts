import type { RepoType } from "@mp-lb/simplcode-app";
import type { RepoTypeDriver } from "@mp-lb/simplcode-repo-core";
import { githubRepoType } from "@mp-lb/simplcode-repo-github";
import { folderRepoType } from "./folderRepoType.ts";

/** Every repo type, by id: each type in `RepoType` must have its driver here. */
export const repoTypes: Readonly<Record<RepoType, RepoTypeDriver>> = {
  github: githubRepoType,
  folder: folderRepoType,
};
