import type { DraftOrganization, OrganizerError } from "@mp-lb/simplkode-app"

/** How an organizer call went. */
export type OrganizerOutcome =
  | { readonly ok: true; readonly value: DraftOrganization }
  | {
      readonly ok: false
      readonly reason: OrganizerError["reason"]
      readonly message: string
    }
