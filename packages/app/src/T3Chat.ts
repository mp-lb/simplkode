import * as Schema from "effect/Schema";

/** A chat in T3 Code that can be imported: one whose Claude conversation is still on disk. */
export const T3Chat = Schema.Struct({
  /** T3's id for the chat. */
  id: Schema.String,
  title: Schema.String,
  /** T3's project for the chat, or null when it had none. */
  project: Schema.NullOr(Schema.String),
  /** When the chat last changed in T3, as an ISO timestamp. */
  updatedAt: Schema.String,
  archived: Schema.Boolean,
  /** Claude is still working in T3. An import now misses whatever it does next. */
  working: Schema.Boolean,
  /** It was imported before; importing it again replaces that copy. */
  imported: Schema.Boolean,
  /** The source to record with `recordImport` once it's imported. */
  source: Schema.String,
  /** The path of the chat's Claude transcript, to pass to the sessions `import` call. */
  transcript: Schema.String,
});
export type T3Chat = typeof T3Chat.Type;
