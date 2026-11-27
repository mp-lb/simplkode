/** What the main area shows: a draft for a new session, or an existing one. */
export type Selection = { kind: "draft" } | { kind: "session"; id: string }
