import { Laptop } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useNow } from "./sidebar/useNow"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { computerStateText } from "../fleet/computerStateText"
import { useFleetView } from "../fleet/useFleetView"

/**
 * Which computer a new chat starts on, beside the model, when there's more
 * than one. Computers that can't take it now (offline, or needing an
 * update) are listed, with why, but can't be picked.
 */
export function ComputerPicker() {
  const fleet = useFleetView()
  const now = useNow((now) => now + 60_000)
  const members = fleet?.members() ?? []
  if (!fleet || members.length < 2) return null
  const picked = members.find((one) => one.id === fleet.newChatsOn())

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            aria-label={`Computer: ${picked?.name ?? "none"}`}
          />
        }
      >
        <Laptop />
        <span className="max-w-28 truncate">{picked?.name ?? "Computer"}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuRadioGroup
          value={picked?.id ?? ""}
          onValueChange={(id: string) => fleet.setNewChatsOn(id)}
        >
          {members.map((member) => (
            <DropdownMenuRadioItem
              key={member.id}
              value={member.id}
              disabled={member.state.status !== "online"}
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate">{member.name}</span>
                <span className="text-xs text-muted-foreground">
                  {member.local
                    ? "This computer"
                    : computerStateText(member, now)}
                </span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
