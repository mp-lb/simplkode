import {
  DATA_EXPORT_VERSION,
  type DataExport,
  type ResolvedRepo,
} from "@mp-lb/simplcode-app";
import { toExportedRepo } from "./toExportedRepo.ts";

/**
 * Every repo as a portable copy, sorted by slug so exports of the same repos
 * compare equal. It holds each repo's settings in effect, so it reads as a
 * full record, and which of them the app overrides, so importing it stores
 * only those and leaves the rest to `.simplcode/config.yaml`.
 */
export const exportRepos = (
  repos: ReadonlyArray<ResolvedRepo>,
): DataExport => ({
  version: DATA_EXPORT_VERSION,
  repos: [...repos]
    .sort((a, b) => a.slug.toLowerCase().localeCompare(b.slug.toLowerCase()))
    .map(toExportedRepo),
});
