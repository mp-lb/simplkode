import { useSetAtom } from "jotai"
import { Import, Keyboard, Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { formatKeys } from "../shortcuts/formatKeys"
import { ShortcutsDialog } from "../shortcuts/ShortcutsDialog"
import { type ShortcutId, shortcuts } from "../shortcuts/shortcuts"
import { openDialogAtom } from "./openDialogAtom"
import { SettingsDialog } from "./SettingsDialog"

/** The strip across the top of the window, for app-wide things such as settings. */
export function Toolbar() {
  const setOpenDialog = useSetAtom(openDialogAtom)

  return (
    <header className="flex h-8 shrink-0 items-center gap-1 border-b px-3">
      <span className="text-xs font-medium">Simplcode</span>
      <div className="flex-1" />
      <ToolbarButton
        label="Import from T3 Code"
        onClick={() => setOpenDialog("importT3")}
      >
        <Import />
      </ToolbarButton>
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
