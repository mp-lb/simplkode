const ESC = "\u001b"
const BEL = "\u0007"

// Colour, cursor and title sequences a command may print for a terminal.
const ANSI = new RegExp(
  [
    `${ESC}\\[[0-?]*[ -/]*[@-~]`,
    `${ESC}\\][^${BEL}${ESC}]*(?:${BEL}|${ESC}\\\\)`,
    `${ESC}[@-Z\\\\-_]`,
  ].join("|"),
  "g"
)

/** `text` without terminal escape sequences, as plain text shows it. */
export const stripAnsi = (text: string) => text.replace(ANSI, "")
