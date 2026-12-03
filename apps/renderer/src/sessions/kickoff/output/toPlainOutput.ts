import { stripAnsi } from "./stripAnsi"

/**
 * A command's output as plain lines: escape sequences gone, and a line a
 * progress bar redrew (with carriage returns) showing only its last state.
 */
export const toPlainOutput = (text: string) =>
  stripAnsi(text)
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.slice(line.lastIndexOf("\r") + 1))
    .join("\n")
