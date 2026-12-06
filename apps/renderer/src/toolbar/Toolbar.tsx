import { useAtomValue, useSetAtom } from "jotai"
import {
  Blocks,
  FolderGit2,
  Keyboard,
  MessageCircle,
  Settings,
} from "lucide-react"
import { appScreenAtom } from "../appScreen/appScreenAtom"
import { useToggleQuickChats } from "../quickChats/useToggleQuickChats"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { DebugDialog } from "../debug/DebugDialog"
import { GitDialog } from "../git/GitDialog"
import { IntegrationsDialog } from "../integrations/IntegrationsDialog"
import { ReposDialog } from "../repos/ReposDialog"
import { CommandPalette } from "../palette/CommandPalette"
import { ShortcutsDialog } from "../shortcuts/ShortcutsDialog"
import type { ShortcutId } from "../shortcuts/shortcuts"
import { useShortcutLabel } from "../shortcuts/useShortcutLabel"
import { AgentStats } from "./AgentStats"
import { DevBadge } from "./DevBadge"
import { MachineStats } from "./MachineStats"
import { NewChatButton } from "./NewChatButton"
import { openDialogAtom } from "./openDialogAtom"
import { SearchButton } from "./SearchButton"
import { SettingsDialog } from "../settings/SettingsDialog"
import { ToolbarOverflowMenu } from "./ToolbarOverflowMenu"
import { UpdateReadyButton } from "./UpdateReadyButton"
import { UpdatesDialog } from "./UpdatesDialog"
import { SetupWizardDialog } from "../wizard/SetupWizardDialog"

/**
 * The window's title bar: app-wide things, left-aligned. It's also where the
 * window is dragged from, and the system's window buttons sit over its far
 * end (see titleBar.ts in apps/desktop); the padding keeps clear of them.
 */
export function Toolbar() {
  const setOpenDialog = useSetAtom(openDialogAtom)
  const quickChatsShown = useAtomValue(appScreenAtom) === "quickChats"
  const toggleQuickChats = useToggleQuickChats()

  return (
    <header
      className="flex h-8 shrink-0 items-center gap-1 border-b bg-toolbar [-webkit-app-region:drag]"
      style={{
        paddingLeft: "max(0.5rem, env(titlebar-area-x, 0px))",
        paddingRight:
          "calc(100vw - env(titlebar-area-x, 0px) - env(titlebar-area-width, 100vw))",
      }}
    >
      <DevBadge />
      <NewChatButton />
      <SearchButton />
      <UpdateReadyButton />
      <ToolbarButton
        label="Keyboard shortcuts"
        shortcut="showShortcuts"
        onClick={() => setOpenDialog("shortcuts")}
      >
        <Keyboard />
      </ToolbarButton>
      {/* Tucked in with the icon buttons, so agents keep the spotlight. */}
      <ToolbarButton
        label={quickChatsShown ? "Back to agents" : "Quick chats"}
        hint={quickChatsShown ? null : "Ask any model a quick question"}
        shortcut="toggleQuickChats"
        pressed={quickChatsShown}
        onClick={toggleQuickChats}
      >
        <MessageCircle />
      </ToolbarButton>
      <ToolbarButton
        label="Repos"
        shortcut="openRepos"
        onClick={() => setOpenDialog("repos")}
      >
        <FolderGit2 />
      </ToolbarButton>
      <ToolbarButton
        label="Integrations"
        shortcut="openIntegrations"
        onClick={() => setOpenDialog("integrations")}
      >
        <Blocks />
      </ToolbarButton>
      <ToolbarButton
        label="Settings"
        shortcut="openSettings"
        onClick={() => setOpenDialog("settings")}
      >
        <Settings />
      </ToolbarButton>
      <ToolbarOverflowMenu />
      <AgentStats />
      <MachineStats />
      <UpdatesDialog />
      <CommandPalette />
      <GitDialog />
      <ShortcutsDialog />
      <ReposDialog />
      <IntegrationsDialog />
      <SettingsDialog />
      <SetupWizardDialog />
      <DebugDialog />
    </header>
  )
}

function ToolbarButton({
  label,
  hint = null,
  shortcut,
  pressed,
  onClick,
  children,
}: {
  label: string
  /** A line under the label in the tooltip, saying what it's for. */
  hint?: string | null
  shortcut?: ShortcutId
  /** For a toggle: whether it's on. */
  pressed?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  const keys = useShortcutLabel(shortcut)

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-sm"
            variant={pressed ? "secondary" : "ghost"}
            aria-label={label}
            aria-pressed={pressed}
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
        {hint ? <p className="text-muted-foreground">{hint}</p> : null}
      </TooltipContent>
    </Tooltip>
  )
}
