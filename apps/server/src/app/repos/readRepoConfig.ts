import { readFile } from "node:fs/promises";
import {
  RepoFileConfig,
  type RepoConfigStatus,
} from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { parse as parseYaml } from "yaml";
import { repoConfigPath } from "./repoConfigPath.ts";

const decodeConfig = Schema.decodeUnknownSync(RepoFileConfig);

const isMissingError = (error: unknown): boolean => {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? (error as { code?: unknown }).code
      : undefined;
  return code === "ENOENT" || code === "ENOTDIR";
};

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Reads and validates `<localPath>/.simplcode/config.yaml` off disk.
 * Never fails: a missing file returns `missing`, and malformed YAML or an
 * invalid shape returns `invalid` with a short message.
 */
export const readRepoConfig = (
  localPath: string,
): Effect.Effect<RepoConfigStatus> =>
  Effect.promise(async (): Promise<RepoConfigStatus> => {
    let raw: string;
    try {
      raw = await readFile(repoConfigPath(localPath), "utf8");
    } catch (error) {
      if (isMissingError(error)) return { _tag: "missing" };
      return { _tag: "invalid", message: errorMessage(error) };
    }

    let parsed: unknown;
    try {
      parsed = parseYaml(raw);
    } catch (error) {
      return { _tag: "invalid", message: errorMessage(error) };
    }

    if (parsed === null || parsed === undefined) {
      return { _tag: "loaded", config: {} };
    }

    if (typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        _tag: "invalid",
        message: "Expected a YAML mapping of repo settings.",
      };
    }

    try {
      const config = decodeConfig(parsed);
      return { _tag: "loaded", config };
    } catch (error) {
      return { _tag: "invalid", message: errorMessage(error) };
    }
  });
