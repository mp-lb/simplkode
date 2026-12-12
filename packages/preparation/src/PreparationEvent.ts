/** What preparation logs: each call, with how long the model took. */
export type PreparationEvent = {
  readonly event: "prepared";
  readonly ok: boolean;
  readonly ms: number;
  readonly message?: string;
};
