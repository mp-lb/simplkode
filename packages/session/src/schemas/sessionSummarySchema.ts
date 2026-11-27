import { z } from "zod";
import { sessionStatusSchema } from "./sessionStatusSchema";

/** What the sidebar needs to list a session. */
export const sessionSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  providerId: z.string(),
  cwd: z.string(),
  status: sessionStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type SessionSummary = z.infer<typeof sessionSummarySchema>;
