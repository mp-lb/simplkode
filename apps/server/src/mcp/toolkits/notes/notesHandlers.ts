import * as Effect from "effect/Effect";
import * as AppStores from "../../../app/AppStores.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import { NotesToolkit } from "./NotesToolkit.ts";
import { readNotes } from "./readNotes.ts";
import { writeNotes } from "./writeNotes.ts";

export const notesHandlers = NotesToolkit.toLayer(
  Effect.gen(function* () {
    const { labels } = yield* AppStores.AppStores;
    return {
      read_notes: () =>
        Effect.gen(function* () {
          const scope = yield* McpInvocationContext.McpInvocationContext;
          return yield* readNotes(labels, scope);
        }),
      write_notes: (input) =>
        Effect.gen(function* () {
          const scope = yield* McpInvocationContext.McpInvocationContext;
          return yield* writeNotes(labels, scope, input);
        }),
    };
  }),
);
