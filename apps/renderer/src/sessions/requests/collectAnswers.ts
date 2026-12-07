import type { Question } from "@mp-lb/simplkode-sessions"

/** Each question's answer: its own typed answer if any, else the chosen options. */
export function collectAnswers(
  questions: ReadonlyArray<Question>,
  chosen: Record<string, string[]>,
  custom: Record<string, string>
): Record<string, string[]> {
  return Object.fromEntries(
    questions.map((question) => {
      const own = custom[question.id]?.trim()

      return [question.id, own ? [own] : (chosen[question.id] ?? [])]
    })
  )
}
