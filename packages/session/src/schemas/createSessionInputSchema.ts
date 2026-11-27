import { z } from "zod";

/** A session is created by sending its first message. */
export const createSessionInputSchema = z.object({
  providerId: z.string().min(1),
  cwd: z.string().min(1),
  text: z.string().trim().min(1),
});

export type CreateSessionInput = z.infer<typeof createSessionInputSchema>;
