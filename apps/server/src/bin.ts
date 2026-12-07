// Stub for T3 Code's apps/server/src/bin.ts.
// simplkode starts the server from simplkode/main.ts; this entry only runs the
// worker subcommands ported server code spawns (`__document-text`).
import { extractDocumentText } from "./provider/documentTextWorker.ts";

const command = process.argv[2];

if (command === "__document-text") {
  try {
    process.stdout.write(await extractDocumentText(process.argv[3]!, process.argv[4]!));
  } catch (error) {
    if (error instanceof Error && "code" in error && /^E[A-Z0-9]+$/.test(String(error.code))) {
      throw error;
    }
    // Exit 2 identifies document rejections; OS and process failures remain retryable.
    process.exitCode = 2;
  }
} else {
  throw new Error(`Unknown command: ${command ?? "(none)"}`);
}
