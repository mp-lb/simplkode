import type { Session } from "../schemas/sessionSchema";
import type { SessionItem } from "../schemas/sessionItemSchema";

export type AppliedEvent = {
  session: Session;
  /** Items added or changed by the event, in timeline order. */
  changedItems: SessionItem[];
};
