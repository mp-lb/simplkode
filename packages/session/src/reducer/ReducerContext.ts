export type ReducerContext = {
  /** ISO timestamp for the event. */
  now: string;
  newId: () => string;
};
