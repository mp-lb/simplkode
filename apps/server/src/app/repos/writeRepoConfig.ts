import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { RepoError, type RepoFileConfig } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { stringify as stringifyYaml } from "yaml";
import { repoConfigPath } from "./repoConfigPath.ts";
import { repoTypes } from "./repoTypes.ts";

/**
 * Writes `config` to `<localPath>/.simplcode/config.yaml`, creating the
 * `.simplcode` folder if needed, without touching Git. Returns the path written.
 */
export const writeRepoConfig = (
  localPath: string,
  config: RepoFileConfig,
): Effect.Effect<string, RepoError> =>
  Effect.gen(function* () {
    if (config.type !== undefined && config.remote !== undefined) {
      const problem = repoTypes[config.type].remoteProblem(config.remote);
      if (problem !== null)
        return yield* new RepoError({
          reason: "remote_mismatch",
          message: problem,
        });
    }

    const filePath = repoConfigPath(localPath);
    const yaml = stringifyYaml(config);

    yield* Effect.tryPromise({
      try: async () => {
        await mkdir(dirname(filePath), { recursive: true });
        await writeFile(filePath, yaml, "utf8");
      },
      catch: (error) =>
        new RepoError({
          reason: "write_failed",
          message:
            error instanceof Error
              ? `Couldn't write ${filePath}: ${error.message}`
              : `Couldn't write ${filePath}.`,
        }),
    });

    return filePath;
  });
