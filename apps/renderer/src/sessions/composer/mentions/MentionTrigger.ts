export type MentionTriggerKind = "skill" | "command" | "file"

/** An active `$`, `/`, or `@` token at the caret in the message composer. */
export type MentionTrigger = {
  readonly kind: MentionTriggerKind
  readonly query: string
  readonly rangeStart: number
  readonly rangeEnd: number
}
