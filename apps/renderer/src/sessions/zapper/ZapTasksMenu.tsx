import type { ZapperTask } from "@mp-lb/simplcode-app"
import { Loader2, Workflow } from "lucide-react"
import { useState } from "react"
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { ZapTaskCommandItem } from "./ZapTaskCommandItem"

/** Searchable popover menu of a repo's Zapper tasks. */
export function ZapTasksMenu({
  tasks,
  isRunning,
  onSelectTask,
}: {
  tasks: ReadonlyArray<ZapperTask>
  isRunning: (taskName: string) => boolean
  onSelectTask: (task: ZapperTask) => void
}) {
  const [open, setOpen] = useState(false)
  if (tasks.length === 0) return null

  const runningCount = tasks.filter((task) => isRunning(task.name)).length

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            className="grid size-6 shrink-0 place-items-center text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            aria-label="Zapper tasks"
            title={
              runningCount > 0
                ? `${runningCount} Zapper tasks running`
                : "Tasks"
            }
          />
        }
      >
        {runningCount > 0 ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <Workflow className="size-3.5" />
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 max-w-[calc(100vw-2rem)] p-0">
        <Command label="Search Zapper tasks">
          <CommandInput
            aria-label="Search Zapper tasks"
            placeholder="Search tasks…"
          />
          <CommandList>
            <CommandEmpty>No matching tasks.</CommandEmpty>
            {tasks.map((task) => {
              const running = isRunning(task.name)
              return (
                <ZapTaskCommandItem
                  key={task.name}
                  task={task}
                  running={running}
                  disabled={running}
                  onSelect={() => {
                    setOpen(false)
                    onSelectTask(task)
                  }}
                />
              )
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
