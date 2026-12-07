import { Activity, Ellipsis, LogOut } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ConnectionDetailsDialog } from "./ConnectionDetailsDialog"
import type { PhoneRemote } from "./PhoneRemote"
import { signOut } from "./signOut"

/** The phone page's less-used actions. */
export function PhoneMenu({ remote }: { remote: PhoneRemote }) {
  const [details, setDetails] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button size="icon-sm" variant="ghost" aria-label="More" />}
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setDetails(true)}>
            <Activity />
            Connection details
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => signOut(remote)}>
            <LogOut />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {details ? (
        <ConnectionDetailsDialog
          remote={remote}
          onClose={() => setDetails(false)}
        />
      ) : null}
    </>
  )
}
