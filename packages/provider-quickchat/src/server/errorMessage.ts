/** A model API's error as words for people. */
export const errorMessage = (apiName: string, error: unknown): string =>
  error instanceof Error && error.message.trim() !== ""
    ? error.message
    : `${apiName} couldn't be reached. Try again.`;
