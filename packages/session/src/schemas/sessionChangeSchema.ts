import { z } from "zod";
import { sessionItemSchema } from "./sessionItemSchema";
import { sessionSummarySchema } from "./sessionSummarySchema";

/**
 * Incremental updates for anyone watching sessions. Items are sent one at a
 * time so streaming text doesn't resend the whole timeline.
 */
export const sessionChangeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("summary"), summary: sessionSummarySchema }),
  z.object({
    type: z.literal("item"),
    sessionId: z.string(),
    item: sessionItemSchema,
  }),
]);

export type SessionChange = z.infer<typeof sessionChangeSchema>;
