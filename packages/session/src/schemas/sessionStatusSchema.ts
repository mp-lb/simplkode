import { z } from "zod";

/** `running` while the agent is working on a turn. */
export const sessionStatusSchema = z.enum(["idle", "running", "error"]);

export type SessionStatus = z.infer<typeof sessionStatusSchema>;
