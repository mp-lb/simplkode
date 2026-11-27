import type { Question } from "@mp-lb/simplcode-sessions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toggleAnswer } from "./toggleAnswer"

/** One of the agent's questions: its options, and a box for an own answer. */
export function QuestionField({
  question,
  chosen,
  custom,
  disabled,
  onChosenChange,
  onCustomChange,
}: {
  question: Question
  chosen: ReadonlyArray<string>
  custom: string
  disabled: boolean
  onChosenChange: (chosen: string[]) => void
  onCustomChange: (custom: string) => void
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1">
        <span className="text-xs text-muted-foreground">{question.header}</span>
        <span className="block font-medium">{question.question}</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {question.options.map((option) => (
          <Button
            key={option.label}
            type="button"
            size="sm"
            variant={chosen.includes(option.label) ? "default" : "outline"}
            title={option.description}
            aria-pressed={chosen.includes(option.label)}
            disabled={disabled}
            onClick={() =>
              onChosenChange(
                toggleAnswer(chosen, option.label, question.multiSelect)
              )
            }
          >
            {option.label}
          </Button>
        ))}
      </div>
      {question.allowCustom ? (
        <Input
          aria-label={`Your own answer to: ${question.question}`}
          placeholder="Or type your own answer"
          value={custom}
          disabled={disabled}
          onChange={(event) => onCustomChange(event.target.value)}
        />
      ) : null}
    </fieldset>
  )
}
