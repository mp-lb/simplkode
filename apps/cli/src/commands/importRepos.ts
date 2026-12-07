import type { DataExport } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import { callApp } from "../callApp.ts";
import { CliError } from "../CliError.ts";
import type { ServerAddress } from "../findServer.ts";
import { formatImportPlan } from "../formatImportPlan.ts";

/**
 * `simplkode repos import <file> [--dry-run] [--prune]`: merges an export's
 * repos into the app by slug and lists what changed (or would).
 */
export const importRepos = async (input: {
  readonly server: ServerAddress;
  readonly data: DataExport;
  readonly dryRun: boolean;
  readonly prune: boolean;
}) => {
  const plan = await callApp(input.server, (app) =>
    app
      .importRepos({
        data: input.data,
        prune: input.prune,
        dryRun: input.dryRun,
      })
      .pipe(
        Effect.catchTag("RepoError", (error) =>
          Effect.fail(new CliError(error.message)),
        ),
      ),
  );

  process.stdout.write(`${formatImportPlan(plan, input.dryRun)}\n`);
};
