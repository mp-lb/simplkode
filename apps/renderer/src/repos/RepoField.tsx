import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/** A labelled text field in the repo form, with its problem under it. */
export function RepoField({
  id,
  label,
  value,
  placeholder,
  problem,
  autoFocus,
  onChange,
}: {
  id: string
  label: string
  value: string
  placeholder: string
  problem: string | undefined
  autoFocus?: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value}
        aria-invalid={problem !== undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {problem ? (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      ) : null}
    </div>
  )
}
