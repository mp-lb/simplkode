/**
 * A copy of a Claude transcript that belongs to another session: each entry's
 * `sessionId` becomes `sessionId`. Claude resumes the copy as its own
 * conversation, apart from the original. Lines that aren't JSON stay as they are.
 */
export function retargetClaudeTranscript(transcript: string, sessionId: string): string {
  return transcript
    .split("\n")
    .map((line) => {
      if (line.trim() === "") return line;
      try {
        const entry: unknown = JSON.parse(line);
        if (typeof entry !== "object" || entry === null || !("sessionId" in entry)) return line;
        return JSON.stringify({ ...entry, sessionId });
      } catch {
        return line;
      }
    })
    .join("\n");
}
