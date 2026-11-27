import type { RuntimeMode } from "@mp-lb/simplcode-contracts"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { resolveRuntimeModeOption } from "~/components/chat/runtimeModeConfig"

/** How much the agent may do without asking (T3 Code's runtime modes). */
export function AccessModePicker({
  modes,
  value,
  disabled = false,
  onChange,
}: {
  modes: ReadonlyArray<RuntimeMode>
  value: RuntimeMode
  disabled?: boolean
  onChange: (mode: RuntimeMode) => void
}) {
  const current = resolveRuntimeModeOption(value)
  const CurrentIcon = current.icon

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            aria-label={`Access: ${current.label}`}
          />
        }
      >
        <CurrentIcon />
        {current.label}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-72">
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(mode) => onChange(mode as RuntimeMode)}
        >
          {modes.map((mode) => {
            const option = resolveRuntimeModeOption(mode)
            const Icon = option.icon

            return (
              <DropdownMenuRadioItem
                key={mode}
                value={mode}
                className="items-start"
              >
                <Icon className="mt-0.5" />
                <span className="flex flex-col">
                  <span className="font-medium">{option.label}</span>
                  <span className="text-muted-foreground">
                    {option.description}
                  </span>
                </span>
              </DropdownMenuRadioItem>
            )
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
