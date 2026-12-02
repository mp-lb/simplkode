import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

/**
 * The files agent harnesses read standing instructions from in their
 * working folder: `AGENTS.md` (OpenCode and others) and `CLAUDE.md`
 * (Claude Code).
 */
const INSTRUCTION_FILES = ["AGENTS.md", "CLAUDE.md"];

/** Writes `instructions` into a session's working folder, where its agent reads them. */
export const writeInstructions = (work: string, instructions: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const text = `${instructions.trim()}\n`;
    yield* Effect.forEach(
      INSTRUCTION_FILES,
      (file) => fs.writeFileString(path.join(work, file), text),
      { discard: true },
    );
  }).pipe(Effect.orDie);
