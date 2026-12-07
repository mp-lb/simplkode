import type { ReactNode } from "react"
import { Input } from "@/components/ui/input"
import { FieldLabel } from "./FieldLabel"

/**
 * A labelled text field in the repo form, with its problem (or else its
 * hint) under it and an optional `action` beside its label.
 */
export function RepoField({
  id,
  label,
  value,
  placeholder,
  problem,
  hint,
  autoFocus,
  maxLength,
  action,
  onChange,
}: {
  id: string
  label: string
  value: string
  placeholder: string
  problem: string | undefined
  hint?: string
  autoFocus?: boolean
  maxLength?: number
  action?: ReactNode
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id} action={action}>
        {label}
      </FieldLabel>
      <Input
        id={id}
        autoFocus={autoFocus}
        maxLength={maxLength}
        placeholder={placeholder}
        value={value}
        aria-invalid={problem !== undefined}
        aria-describedby={hint && !problem ? `${id}-hint` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {problem ? (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
