import { Spinner } from "@/components/Spinner"
import { Button } from "@/components/ui/button"

/** A row's action as a button (for the mouse; Enter runs the selected row's), or a spinner while it runs. */
export function GitRowButton({
  label,
  busy,
  selected,
  disabled = false,
  onClick,
}: {
  label: string
  busy: boolean
  selected: boolean
  disabled?: boolean
  onClick: () => void
}) {
  if (busy) return <Spinner label="Working" className="size-3.5 shrink-0" />

  return (
    <Button
      size="xs"
      variant={selected ? "outline" : "ghost"}
      tabIndex={-1}
      disabled={disabled}
      className="shrink-0"
      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
    >
      {label}
      {selected && !disabled ? (
        <span className="text-muted-foreground">↵</span>
      ) : null}
    </Button>
  )
}
