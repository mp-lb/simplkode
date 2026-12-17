import { IntegrationSettings } from "./IntegrationSettings.ts";
import * as Schema from "effect/Schema";
import { ORGANIZER_INSTRUCTIONS_MAX_LENGTH } from "./AppSettings.ts";
import { PinnedTags } from "./PinnedTags.ts";

const changed = <S extends Schema.Top>(value: S) =>
  Schema.Struct({
    value,
    /** When it last changed, on the computer that changed it (ms). */
    changedAt: Schema.Int.check(Schema.isGreaterThan(0)),
  });

/**
 * The settings about you rather than a machine, which every computer in
 * the fleet keeps and passes on: each with when it last changed, so the
 * newest change wins. A setting a computer has never changed is left out,
 * and one it doesn't know is ignored, so new ones need no API bump.
 */
export const SyncedSettings = Schema.Struct({
  integrations: Schema.optional(changed(IntegrationSettings)),
  pinnedTags: Schema.optional(changed(PinnedTags)),
  organizerInstructions: Schema.optional(
    changed(
      Schema.String.check(
        Schema.isMaxLength(ORGANIZER_INSTRUCTIONS_MAX_LENGTH),
      ),
    ),
  ),
});
export type SyncedSettings = typeof SyncedSettings.Type;
