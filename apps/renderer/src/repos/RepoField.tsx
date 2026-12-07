import type { ReactNode } from "react"
import { Input } from "@/components/ui/input"
import { FieldLabel } from "./FieldLabel"
import type { RepoFieldMode } from "./repoFieldMode"

/**
 * A labelled text field in the repo form, with its problem (or else its
 * hint) under it and an optional `action` beside its label. While it
 * inherits from the repo's config file (`mode`), it's disabled and shows
 * the file's value (`inherited`).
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
  mode = "own",
  inherited = "",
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
  mode?: RepoFieldMode
  inherited?: string
  action?: ReactNode
  onChange: (value: string) => void
}) {
  const disabled = mode === "inherited"

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id} mode={mode} action={action}>
        {label}
      </FieldLabel>
      <Input
        // A field becoming editable mounts afresh, so `autoFocus` can take it.
        key={disabled ? "inherited" : "editable"}
        id={id}
        autoFocus={autoFocus}
        maxLength={maxLength}
        placeholder={placeholder}
        disabled={disabled}
        value={disabled ? inherited : value}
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
