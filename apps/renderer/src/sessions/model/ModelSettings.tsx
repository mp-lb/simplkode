import type { ModelChoice } from "@mp-lb/simplkode-sessions"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { Setting } from "./modelConfiguration"
import { withSetting } from "./modelConfiguration"

export function ModelSettings({
  settings,
  choice,
  onChange,
}: {
  settings: readonly Setting[]
  choice: ModelChoice
  onChange: (choice: ModelChoice) => void
}) {
  return (
    <div className="flex shrink-0 flex-col gap-1.5 border-t p-2">
      {settings.map((setting) => {
        const inherited = setting.choices.find(
          (c) => c.value === setting.inherited
        )

        const index = setting.choices.findIndex(
          (c) => c.value === choice.settings?.[setting.id]
        )

        const items = [
          {
            value: "-1",
            label: inherited ? `Inherit · ${inherited.label}` : "Inherit",
          },
          ...setting.choices.map((c, i) => ({
            value: String(i),
            label: c.label,
          })),
        ]

        const active = index === -1 ? inherited : setting.choices[index]
        return (
          <div key={setting.id} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-3">
              <span>{setting.label}</span>
              <Select
                items={items}
                value={String(index)}
                onValueChange={(value) => {
                  if (value !== null)
                    onChange(
                      withSetting(
                        choice,
                        setting.id,
                        setting.choices[Number(value)]?.value
                      )
                    )
                }}
              >
                <SelectTrigger
                  size="sm"
                  aria-label={setting.label}
                  className="max-w-48"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {items.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            {active?.description && (
              <p className="max-w-64 text-muted-foreground">
                {active.description}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}
