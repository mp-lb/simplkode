import { writeFileSync } from "node:fs";
import { callApp } from "../callApp.ts";
import type { ServerAddress } from "../findServer.ts";

/**
 * `simplkode repos export [--output <file>]`: writes every repo as a
 * versioned JSON export to `output`, or stdout.
 */
export const exportRepos = async (input: {
  readonly server: ServerAddress;
  readonly output: string | undefined;
}) => {
  const data = await callApp(input.server, (app) => app.exportRepos());
  const json = `${JSON.stringify(data, null, 2)}\n`;
  if (input.output) {
    writeFileSync(input.output, json);
    process.stderr.write(
      `Exported ${data.repos.length} repos to ${input.output}.\n`,
    );
  } else process.stdout.write(json);
};
