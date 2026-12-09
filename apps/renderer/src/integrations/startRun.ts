import type { IntegrationOffer } from "@mp-lb/simplkode-app"
import type { IntegrationRun } from "./IntegrationRun"

/** A run of `offer` that's just been asked for. */
export const startRun = (offer: IntegrationOffer): IntegrationRun => ({
  action: offer.action,
  label: offer.label,
  runId: null,
  status: "running",
  progress: null,
  output: "",
  url: null,
  terminal: null,
  prompt: null,
  outcome: null,
  startedAt: Date.now(),
  finishedAt: null,
})
