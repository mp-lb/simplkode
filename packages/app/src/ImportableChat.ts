import * as Schema from "effect/Schema";

/** A chat in another app that can be imported: one whose Claude conversation is still on disk. */
export const ImportableChat = Schema.Struct({
  /** The other app's id for the chat. */
  id: Schema.String,
  title: Schema.String,
  /** Where the chat belongs in the other app (a project or folder), or null when it had none. */
  project: Schema.NullOr(Schema.String),
  /** When the chat last changed, as an ISO timestamp. */
  updatedAt: Schema.String,
  archived: Schema.Boolean,
  /** Claude may still be working on it. An import now misses whatever it does next. */
  working: Schema.Boolean,
  /** It was imported before; importing it again replaces that copy. */
  imported: Schema.Boolean,
  /** The source to record with `recordImport` once it's imported. */
  source: Schema.String,
  /** The path of the chat's Claude transcript, to pass to the sessions `import` call. */
  transcript: Schema.String,
});
export type ImportableChat = typeof ImportableChat.Type;
