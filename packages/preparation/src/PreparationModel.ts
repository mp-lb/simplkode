/**
 * Asks the preparation model one question and returns its answer, parsed
 * as JSON and held to `schema`. Throws if the model can't be reached or
 * its answer can't be read. Aborting `signal` cancels the call.
 */
export type PreparationModel = (
  question: {
    readonly prompt: string;
    readonly schema: Record<string, unknown>;
  },
  signal: AbortSignal,
) => Promise<unknown>;
