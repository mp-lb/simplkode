import { useSetAtom } from "jotai"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useShortcutLabel } from "../shortcuts/useShortcutLabel"
import { openDialogAtom } from "./openDialogAtom"

/** The toolbar's "Search" button, labelled like "New chat": it opens the command palette. */
export function SearchButton() {
  const setOpenDialog = useSetAtom(openDialogAtom)
  const keys = useShortcutLabel("commandPalette")

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setOpenDialog("commands")}
            className="mr-1 [-webkit-app-region:no-drag]"
          />
        }
      >
        <Search data-icon="inline-start" />
        Search
      </TooltipTrigger>
      {keys ? <TooltipContent>{keys}</TooltipContent> : null}
    </Tooltip>
  )
}
