import type { Access } from "@mp-lb/simplkode-sessions"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { accessOptions } from "./accessOptions"

/** How much the agent may do without asking. */
export function AccessPicker({
  levels,
  value,
  disabled = false,
  onChange,
}: {
  levels: ReadonlyArray<Access>
  value: Access
  disabled?: boolean
  onChange: (access: Access) => void
}) {
  const current = accessOptions[value]
  const CurrentIcon = current.icon

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="default"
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
          onValueChange={(access) => onChange(access as Access)}
        >
          {levels.map((access) => {
            const option = accessOptions[access]
            const Icon = option.icon

            return (
              <DropdownMenuRadioItem
                key={access}
                value={access}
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
