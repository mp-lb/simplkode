import { useSetAtom } from "jotai"
import { Bug, Ellipsis, Import, RefreshCw, WandSparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { openDialogAtom } from "./openDialogAtom"

/** The toolbar's less-used actions, behind a "More" button. */
export function ToolbarOverflowMenu() {
  const setOpenDialog = useSetAtom(openDialogAtom)

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="More"
                  className="[-webkit-app-region:no-drag]"
                />
              }
            />
          }
        >
          <Ellipsis />
        </TooltipTrigger>
        <TooltipContent>More</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuItem onClick={() => setOpenDialog("updates")}>
          <RefreshCw />
          Updates
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setOpenDialog("importT3")}>
          <Import />
          Import from T3 Code
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setOpenDialog("wizard")}>
          <WandSparkles />
          Setup wizard
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setOpenDialog("debug")}>
          <Bug />
          Debug
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
