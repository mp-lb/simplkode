import { DataExport } from "@mp-lb/simplkode-app"
import * as Schema from "effect/Schema"
import type { CallResult } from "../../server/CallResult"

const decode = Schema.decodeUnknownSync(Schema.fromJsonString(DataExport))

/** Reads a repo export chosen for import, or says why it isn't one. */
export function readRepoExport(text: string): CallResult<DataExport> {
  try {
    return { ok: true, value: decode(text) }
  } catch (error) {
    return {
      ok: false,
      message:
        `That file isn't a simplkode export. ${error instanceof Error ? error.message : ""}`.trim(),
    }
  }
}
