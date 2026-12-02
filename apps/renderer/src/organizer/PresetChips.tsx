import { Button } from "@/components/ui/button"

/** A row of presets to pick from, the one in use shown as picked. */
export function PresetChips({
  label,
  presets,
  picked,
  disabled,
  onPick,
}: {
  label: string
  presets: readonly { id: string; label: string; text: string }[]
  picked: string | null
  disabled: boolean
  onPick: (text: string) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-16 text-muted-foreground">{label}</span>
      {presets.map((preset) => (
        <Button
          key={preset.id}
          size="sm"
          variant={picked === preset.id ? "secondary" : "outline"}
          aria-pressed={picked === preset.id}
          disabled={disabled}
          onClick={() => onPick(preset.text)}
        >
          {preset.label}
        </Button>
      ))}
    </div>
  )
}
