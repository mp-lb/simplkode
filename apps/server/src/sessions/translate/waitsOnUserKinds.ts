/** Kinds of the engine's runtime requests that only the user can answer. */
export const waitsOnUserKinds: ReadonlySet<string> = new Set([
  "command",
  "file-read",
  "file-change",
  "mcp-elicitation",
  "permission",
  "user_input",
]);
