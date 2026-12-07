/** One provider turn's tokens, as the ledger keeps them. */
export interface UsageTurn {
  readonly providerTurnId: string;
  /** simplkode's provider id: the harness that ran the turn. */
  readonly provider: string;
  /** The model the provider reported, or `unknown`. */
  readonly model: string;
  /** When the turn finished, as an ISO 8601 timestamp in UTC. */
  readonly completedAt: string;
  /** Everything sent to the model, cache reads included. */
  readonly inputTokens: number;
  /** The part of the input read from the provider's cache. */
  readonly cachedInputTokens: number;
  /** What the model generated, reasoning included. */
  readonly outputTokens: number;
}
