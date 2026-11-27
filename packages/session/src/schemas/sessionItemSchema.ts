import { z } from "zod";

/** One entry in a session's timeline. */
export const sessionItemSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("user_message"),
    id: z.string(),
    text: z.string(),
    createdAt: z.string(),
  }),
  z.object({
    kind: z.literal("assistant_message"),
    id: z.string(),
    text: z.string(),
    streaming: z.boolean(),
  }),
  z.object({
    kind: z.literal("tool_call"),
    id: z.string(),
    name: z.string(),
    input: z.unknown(),
    output: z.string().nullable(),
    status: z.enum(["running", "completed", "failed"]),
  }),
  z.object({
    kind: z.literal("error"),
    id: z.string(),
    message: z.string(),
  }),
]);

export type SessionItem = z.infer<typeof sessionItemSchema>;
