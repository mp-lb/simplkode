import {
  DATA_EXPORT_VERSION,
  type DataExport,
  type Repo,
} from "@mp-lb/simplcode-app";
import { toExportedRepo } from "./toExportedRepo.ts";

/**
 * Every repo as a portable copy, sorted by slug so exports of the same repos
 * compare equal. It holds the app's own values: anything left empty may
 * still come from a repo's `.simplcode/config.yaml`.
 */
export const exportRepos = (repos: ReadonlyArray<Repo>): DataExport => ({
  version: DATA_EXPORT_VERSION,
  repos: [...repos]
    .sort((a, b) => a.slug.toLowerCase().localeCompare(b.slug.toLowerCase()))
    .map(toExportedRepo),
});
