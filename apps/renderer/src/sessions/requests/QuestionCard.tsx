import type { QuestionRequest } from "@mp-lb/simplcode-sessions"
import { MessageCircleQuestion } from "lucide-react"
import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { collectAnswers } from "./collectAnswers"
import { focusFirstControl } from "./focusFirstControl"
import { QuestionField } from "./QuestionField"
import { useFocusOnMount } from "./useFocusOnMount"

/**
 * Questions the agent is waiting on; one answer goes back for all of them.
 * It fills in like a form: Tab moves between controls, Space picks an option,
 * and Enter answers, or moves on to the next question still unanswered.
 */
export function QuestionCard({
  request,
  responding,
  onAnswer,
}: {
  request: QuestionRequest
  responding: boolean
  onAnswer: (answers: Record<string, string[]>) => void
}) {
  const [chosen, setChosen] = useState<Record<string, string[]>>({})
  const [custom, setCustom] = useState<Record<string, string>>({})
  const form = useRef<HTMLFormElement | null>(null)
  useFocusOnMount(form)

  const answers = collectAnswers(request.questions, chosen, custom)
  const complete = Object.values(answers).every((answer) => answer.length > 0)

  // Enter with `next` chosen: answers if that completes the form, else moves on.
  const submitOrAdvance = (next: Record<string, string[]>) => {
    if (responding) return
    const filled = collectAnswers(request.questions, next, custom)
    const open = request.questions.find((q) => filled[q.id]?.length === 0)

    if (!open) onAnswer(filled)
    else
      focusFirstControl(
        form.current?.querySelector(
          `[data-question-id="${CSS.escape(open.id)}"]`
        )
      )
  }

  return (
    <form
      ref={form}
      aria-label="Questions from the agent"
      className="flex flex-col gap-3 border border-sky-500/50 bg-sky-500/5 p-3 text-sm"
      onSubmit={(event) => {
        event.preventDefault()
        submitOrAdvance(chosen)
      }}
    >
      <h2 className="flex items-center gap-2 font-medium">
        <MessageCircleQuestion className="size-4 text-sky-600" />
        The agent has a question
      </h2>
      {request.questions.map((question) => (
        <QuestionField
          key={question.id}
          question={question}
          chosen={chosen[question.id] ?? []}
          custom={custom[question.id] ?? ""}
          disabled={responding}
          onChosenChange={(next) =>
            setChosen((current) => ({ ...current, [question.id]: next }))
          }
          onCustomChange={(next) =>
            setCustom((current) => ({ ...current, [question.id]: next }))
          }
          onEnter={(next) => {
            const updated = { ...chosen, [question.id]: next }
            setChosen(updated)
            submitOrAdvance(updated)
          }}
        />
      ))}
      <div className="flex items-center justify-end gap-3">
        <span className="hidden text-xs text-muted-foreground sm:inline">
          Space picks · Enter answers
        </span>
        <Button type="submit" size="sm" disabled={!complete || responding}>
          Answer
        </Button>
      </div>
    </form>
  )
}
