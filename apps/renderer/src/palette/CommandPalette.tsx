import { useAtom, useAtomValue, useSetAtom } from "jotai"
import { useRef } from "react"
import { CommandDialog } from "@/components/ui/command"
import { gitPaletteItems } from "../git/gitPaletteItems"
import { gitWorkflowAtom } from "../git/gitWorkflowAtom"
import { useChatRepos } from "../git/useChatRepos"
import { useGitEnabled } from "../git/useGitEnabled"
import { commandsAtom } from "../shortcuts/commandsAtom"
import { shortcutSchemeAtom } from "../shortcuts/shortcutSchemeAtom"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { currentChatAtom } from "./currentChatAtom"
import { paletteCommands } from "./paletteCommands"
import type { PaletteItem } from "./PaletteItem"
import { PaletteSearch } from "./PaletteSearch"
import { useChatPaletteItems } from "./useChatPaletteItems"

/**
 * Every command on screen, with its keys in the scheme that's on, and the
 * git commands; once you search, every chat and draft too (archived chats
 * aside). Commands without keys in the scheme are here too.
 */
export function CommandPalette() {
  const [open, setOpen] = useAtom(openDialogAtom)
  const scheme = useAtomValue(shortcutSchemeAtom)
  const currentChat = useAtomValue(currentChatAtom)
  const chatHasRepos = useChatRepos(currentChat).length > 0
  const gitEnabled = useGitEnabled()
  const startGit = useSetAtom(gitWorkflowAtom)
  // Runs once the palette has closed, so its focus handling is done.
  const picked = useRef<(() => void) | null>(null)

  const items: ReadonlyArray<PaletteItem> = [
    ...paletteCommands(useAtomValue(commandsAtom), scheme),
    ...(gitEnabled
      ? gitPaletteItems({
          chat: chatHasRepos ? currentChat : null,
          start: startGit,
        })
      : []),
    ...useChatPaletteItems(),
  ]

  return (
    <CommandDialog
      title="Commands"
      description="Search for a command to run, or a chat or draft to open"
      open={open === "commands"}
      onOpenChange={(next) => setOpen(next ? "commands" : null)}
      onOpenChangeComplete={(next) => {
        if (next) return
        picked.current?.()
        picked.current = null
      }}
    >
      <PaletteSearch
        items={items}
        onSelect={(item) => {
          picked.current = item.run
          setOpen(null)
        }}
      />
    </CommandDialog>
  )
}
