import type { QuestionRequest } from "@mp-lb/simplcode-sessions"
import { MessageCircleQuestion } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { QuestionField } from "./QuestionField"

/** Questions the agent is waiting on; one answer goes back for all of them. */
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

  const answers = Object.fromEntries(
    request.questions.map((question) => {
      const own = custom[question.id]?.trim()

      return [question.id, own ? [own] : (chosen[question.id] ?? [])]
    })
  )

  const complete = Object.values(answers).every((answer) => answer.length > 0)

  return (
    <form
      aria-label="Questions from the agent"
      className="flex flex-col gap-3 border border-sky-500/50 bg-sky-500/5 p-3 text-sm"
      onSubmit={(event) => {
        event.preventDefault()
        if (complete) onAnswer(answers)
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
        />
      ))}
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={!complete || responding}>
          Answer
        </Button>
      </div>
    </form>
  )
}
