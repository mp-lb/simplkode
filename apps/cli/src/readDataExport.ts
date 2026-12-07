import { DataExport } from "@mp-lb/simplcode-app";
import * as Schema from "effect/Schema";
import { CliError } from "./CliError.ts";

const decode = Schema.decodeUnknownSync(DataExport);

/**
 * Reads an export (`{ "version": 1, "repos": [...] }`) from JSON text,
 * failing with a `CliError` that names the problem and where it came from.
 */
export const readDataExport = (text: string, source: string): DataExport => {
  let json: unknown;

  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new CliError(
      `${source} isn't valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  try {
    return decode(json);
  } catch (error) {
    throw new CliError(
      `${source} isn't a Simplcode export: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
};
