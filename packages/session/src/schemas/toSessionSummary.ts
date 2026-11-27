import type { Session } from "./sessionSchema";
import type { SessionSummary } from "./sessionSummarySchema";

export const toSessionSummary = ({
  id,
  title,
  providerId,
  cwd,
  status,
  createdAt,
  updatedAt,
}: Session): SessionSummary => ({
  id,
  title,
  providerId,
  cwd,
  status,
  createdAt,
  updatedAt,
});
