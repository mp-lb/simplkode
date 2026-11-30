import { useAtomValue, useSetAtom } from "jotai"
import { Keyboard, ListFilter, Plus, Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { formatKeys } from "../shortcuts/formatKeys"
import { ShortcutsDialog } from "../shortcuts/ShortcutsDialog"
import { newChatAtom } from "../shortcuts/newChatAtom"
import { isFiltering } from "../sessions/sidebar/tagFilter"
import { tagFilterAtom } from "../sessions/sidebar/tagFilterAtom"
import { useAllTags } from "../sessions/tags/useAllTags"
import { type ShortcutId, shortcuts } from "../shortcuts/shortcuts"
import { DevBadge } from "./DevBadge"
import { openDialogAtom } from "./openDialogAtom"
import { SettingsDialog } from "../settings/SettingsDialog"
import { ToolbarOverflowMenu } from "./ToolbarOverflowMenu"
import { UpdateReadyButton } from "./UpdateReadyButton"
import { UpdatesDialog } from "./UpdatesDialog"

/**
 * The window's title bar: app-wide things, left-aligned. It's also where the
 * window is dragged from, and the system's window buttons sit over its far
 * end (see titleBar.ts in apps/desktop); the padding keeps clear of them.
 */
export function Toolbar() {
  const setOpenDialog = useSetAtom(openDialogAtom)
  const newChat = useAtomValue(newChatAtom)
  const hasTags = useAllTags().length > 0
  const setTagFilter = useSetAtom(tagFilterAtom)
  const filtering = isFiltering(useAtomValue(tagFilterAtom))

  return (
    <header
      className="flex h-8 shrink-0 items-center gap-1 border-b [-webkit-app-region:drag]"
      style={{
        paddingLeft: "max(0.5rem, env(titlebar-area-x, 0px))",
        paddingRight:
          "calc(100vw - env(titlebar-area-x, 0px) - env(titlebar-area-width, 100vw))",
      }}
    >
      <DevBadge />
      <ToolbarButton
        label="New chat"
        shortcut="newChat"
        onClick={() => newChat?.start()}
      >
        <Plus />
      </ToolbarButton>
      <UpdateReadyButton />
      {hasTags ? (
        <ToolbarButton
          label={filtering ? "Filter by tag (on)" : "Filter by tag"}
          // While it filters, the panel stays open; only Clear closes it.
          onClick={() =>
            setTagFilter((current) => ({
              ...current,
              open: isFiltering(current) ? true : !current.open,
            }))
          }
        >
          <ListFilter className={filtering ? "text-primary" : undefined} />
        </ToolbarButton>
      ) : null}
      <ToolbarButton
        label="Keyboard shortcuts"
        shortcut="showShortcuts"
        onClick={() => setOpenDialog("shortcuts")}
      >
        <Keyboard />
      </ToolbarButton>
      <ToolbarButton
        label="Settings"
        shortcut="openSettings"
        onClick={() => setOpenDialog("settings")}
      >
        <Settings />
      </ToolbarButton>
      <ToolbarOverflowMenu />
      <UpdatesDialog />
      <ShortcutsDialog />
      <SettingsDialog />
    </header>
  )
}

function ToolbarButton({
  label,
  shortcut,
  onClick,
  children,
}: {
  label: string
  shortcut?: ShortcutId
  onClick: () => void
  children: React.ReactNode
}) {
  const keys = shortcut
    ? (formatKeys(shortcuts[shortcut].keys)[0]?.join(" ") ?? "")
    : ""

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={label}
            onClick={onClick}
            className="[-webkit-app-region:no-drag]"
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>
        {label}
        {keys ? <span className="text-muted-foreground"> {keys}</span> : null}
      </TooltipContent>
    </Tooltip>
  )
}
