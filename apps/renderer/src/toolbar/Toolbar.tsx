import { useSetAtom } from "jotai"
import { Blocks, FolderGit2, Keyboard, Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { DebugDialog } from "../debug/DebugDialog"
import { GitDialog } from "../git/GitDialog"
import { IntegrationsDialog } from "../integrations/IntegrationsDialog"
import { JobCenterButton } from "../jobCenter/JobCenterButton"
import { LocksButton } from "../locks/LocksButton"
import { RemoteControlButton } from "../remote/RemoteControlButton"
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
import { TokenUsageButton } from "../usage/TokenUsageButton"

/**
 * The window's title bar: app-wide things, left-aligned. It's also where the
 * window is dragged from, and the system's window buttons sit over its far
 * end (see titleBar.ts in apps/desktop); the padding keeps clear of them.
 */
export function Toolbar() {
  const setOpenDialog = useSetAtom(openDialogAtom)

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
      <TokenUsageButton />
      <LocksButton />
      <JobCenterButton />
      <RemoteControlButton />
      <UpdatesDialog />
      <CommandPalette />
      <GitDialog />
      <ShortcutsDialog />
      <ReposDialog />
      <IntegrationsDialog />
      <SettingsDialog />
      <DebugDialog />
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
  const keys = useShortcutLabel(shortcut)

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
