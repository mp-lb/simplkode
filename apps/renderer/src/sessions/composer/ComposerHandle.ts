/**
 * What a session's composer lets the rest of the session view do to it. A feed
 * reaches it through `FeedProps.composer`, never directly, so any feed works
 * with any composer. Modelled on T3 Code's `ChatComposerHandle`, which its
 * chat view calls for the feed (quoting, replying, editing a rewound prompt,
 * files dropped on the feed).
 */
export type ComposerHandle = {
  /** Replaces the draft, as when an earlier prompt is taken back to edit. */
  setText: (text: string) => void
  /** Adds a block of text after the draft, as when quoting a reply. */
  insertText: (text: string) => void
  /** Puts the cursor at the end of the draft. */
  focus: () => void
  /** Attaches files, as when they're dropped on the feed. */
  addFiles: (files: File[]) => void
  /** Sends the draft as the send button would, or, with nothing to send, focuses it. */
  submit: () => void
}
