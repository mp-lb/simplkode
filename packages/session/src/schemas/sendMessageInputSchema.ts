import { z } from "zod";

export const sendMessageInputSchema = z.object({
  sessionId: z.string().min(1),
  text: z.string().trim().min(1),
});

export type SendMessageInput = z.infer<typeof sendMessageInputSchema>;
