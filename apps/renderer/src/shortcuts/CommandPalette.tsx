import { useAtom, useAtomValue } from "jotai"
import { useRef } from "react"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { commandsAtom } from "./commandsAtom"
import { paletteCommands } from "./paletteCommands"
import { shortcutAreas } from "./shortcutAreas"
import { ShortcutKeys } from "./ShortcutKeys"
import { shortcutSchemeAtom } from "./shortcutSchemeAtom"

/**
 * Every command on screen, searchable by name, with its keys in the scheme
 * that's on. Commands without keys in the scheme are here too.
 */
export function CommandPalette() {
  const [open, setOpen] = useAtom(openDialogAtom)
  const scheme = useAtomValue(shortcutSchemeAtom)
  const commands = paletteCommands(useAtomValue(commandsAtom), scheme)
  // Runs once the palette has closed, so its focus handling is done.
  const picked = useRef<(() => void) | null>(null)

  return (
    <CommandDialog
      title="Commands"
      description="Search for a command to run"
      open={open === "commands"}
      onOpenChange={(next) => setOpen(next ? "commands" : null)}
      onOpenChangeComplete={(next) => {
        if (next) return
        picked.current?.()
        picked.current = null
      }}
    >
      <Command>
        <CommandInput placeholder="Search commands" />
        <CommandList>
          <CommandEmpty>No commands found.</CommandEmpty>
          {shortcutAreas.map(({ area, title }) => (
            <CommandGroup key={area} heading={title}>
              {commands
                .filter((command) => command.area === area)
                .map((command) => (
                  <CommandItem
                    key={command.id}
                    value={command.description}
                    onSelect={() => {
                      picked.current = command.run
                      setOpen(null)
                    }}
                  >
                    {command.description}
                    {command.binding ? (
                      <span data-slot="command-shortcut" className="ml-auto">
                        <ShortcutKeys binding={command.binding} />
                      </span>
                    ) : null}
                  </CommandItem>
                ))}
            </CommandGroup>
          ))}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
