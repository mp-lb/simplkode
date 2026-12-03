import { Ellipsis, Unlink } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { forgetPairing } from "./forgetPairing"
import type { PhoneRemote } from "./PhoneRemote"

/** The phone page's less-used actions. */
export function PhoneMenu({ remote }: { remote: PhoneRemote }) {
  const forget = () => {
    if (!confirm("Forget this computer? You'll need a new pairing link."))
      return
    remote.close()
    forgetPairing()
    location.reload()
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button size="icon-sm" variant="ghost" aria-label="More" />}
      >
        <Ellipsis />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={forget}>
          <Unlink />
          Forget this computer
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
