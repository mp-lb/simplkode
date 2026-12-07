import type { DraftField } from "@mp-lb/simplkode-app"
import type { DraftSetup } from "./DraftSetup"

/** Whether the user has set `field`, so the organizer leaves it alone. */
export const isUserSet = (setup: DraftSetup, field: DraftField) =>
  setup.userSet.includes(field)
