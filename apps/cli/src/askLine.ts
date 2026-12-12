import { createInterface } from "node:readline/promises";

/**
 * Asks a question on the terminal and resolves with the answer's line;
 * `signal` stops asking.
 */
export const askLine = async (question: string, signal: AbortSignal) => {
  const terminal = createInterface({
    input: process.stdin,
    output: process.stderr,
  });

  try {
    return await terminal.question(question, { signal });
  } finally {
    terminal.close();
  }
};
