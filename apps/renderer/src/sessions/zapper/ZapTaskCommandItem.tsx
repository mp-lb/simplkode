import type { ZapperTask } from "@mp-lb/simplcode-app"
import { CommandItem } from "@/components/ui/command"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

/** One searchable Zapper task row inside the tasks command popover. */
export function ZapTaskCommandItem({
  task,
  running,
  disabled,
  onSelect,
}: {
  task: ZapperTask
  running: boolean
  disabled: boolean
  onSelect: () => void
}) {
  const item = (
    <CommandItem
      value={task.name}
      keywords={[task.name, task.desc ?? ""]}
      disabled={disabled}
      onSelect={onSelect}
    >
      <span className="min-w-0 flex-1 truncate">{task.name}</span>
      {running ? (
        <span className="text-xs text-muted-foreground">Running…</span>
      ) : null}
    </CommandItem>
  )

  if (!task.desc) return item

  return (
    <Tooltip>
      <TooltipTrigger render={item} />
      <TooltipContent side="right">{task.desc}</TooltipContent>
    </Tooltip>
  )
}
