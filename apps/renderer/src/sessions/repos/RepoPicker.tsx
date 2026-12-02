import type { Repo } from "@mp-lb/simplcode-app"
import { Plus } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

/** An "Add repo" button opening a search of `repos`; picking one adds it. */
export function RepoPicker({
  repos,
  onPick,
}: {
  repos: ReadonlyArray<Repo>
  onPick: (repo: Repo) => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button size="xs" variant="ghost" className="text-muted-foreground" />
        }
      >
        <Plus />
        Add repo
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <Command>
          <CommandInput placeholder="Find a repo" />
          <CommandList>
            <CommandEmpty>No repos found.</CommandEmpty>
            {repos.map((repo) => (
              <CommandItem
                key={repo.id}
                value={repo.slug}
                keywords={[...repo.tags]}
                onSelect={() => {
                  setOpen(false)
                  onPick(repo)
                }}
              >
                {repo.slug}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
