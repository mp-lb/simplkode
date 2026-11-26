import { z } from "zod";

/**
 * Identifies which copy of Simplcode a window belongs to: an installed release,
 * or a development build started by Zap from a checkout.
 */
export const buildInfoSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("release") }),
  z.object({
    kind: z.literal("dev"),
    instance: z.string().min(1),
    branch: z.string().min(1).nullable(),
  }),
]);

export type BuildInfo = z.infer<typeof buildInfoSchema>;
export type DevBuildInfo = Extract<BuildInfo, { kind: "dev" }>;
