import type { SecretRequestStatus } from "@mp-lb/simplcode-contracts";

const outcomes: Record<SecretRequestStatus, string> = {
  pending: "waiting for an answer",
  saved: "saved",
  declined: "declined",
  cancelled: "request ended",
};

/** What a transcript says about a secret request card. Never the value: the card has none. */
export const secretRequestNotice = (
  label: string,
  status: SecretRequestStatus,
): string => `Asked for ${label}: ${outcomes[status]}.`;
