import * as Schema from "effect/Schema";
import { ExportedRepo } from "./ExportedRepo.ts";

/** The export format's version; a breaking change to it bumps this. */
export const DATA_EXPORT_VERSION = 1;

/**
 * A portable copy of the app's data, written as JSON by `exportRepos` and
 * read back by `importRepos`. Only repos for now; other kinds of data (such
 * as settings) can join as further sections beside `repos`.
 */
export const DataExport = Schema.Struct({
  version: Schema.Literal(DATA_EXPORT_VERSION),
  repos: Schema.Array(ExportedRepo),
});
export type DataExport = typeof DataExport.Type;
