import { composeOrganizerInstructions } from "./composeOrganizerInstructions.ts";
import { organizerLabelStyles } from "./organizerLabelStyles.ts";
import { organizerTagSchemes } from "./organizerTagSchemes.ts";

/** What the organizer is told until the user writes their own: playful labels, tagged by type of work. */
export const DEFAULT_ORGANIZER_INSTRUCTIONS = composeOrganizerInstructions(
  organizerLabelStyles[1].text,
  organizerTagSchemes[0].text,
);
