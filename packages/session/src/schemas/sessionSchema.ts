import { z } from "zod";
import { sessionItemSchema } from "./sessionItemSchema";
import { sessionSummarySchema } from "./sessionSummarySchema";

/** A session with its full timeline, as persisted. */
export const sessionSchema = sessionSummarySchema.extend({
  /** The provider's conversation id, used to resume after a restart. */
  providerSessionId: z.string().nullable(),
  items: z.array(sessionItemSchema),
});

export type Session = z.infer<typeof sessionSchema>;
