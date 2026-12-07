import { LockKeyhole } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { useAccountState } from "../account/useAccountState"
import { RemoteControlPanel } from "./RemoteControlPanel"
import { RemoteStatusDot } from "./RemoteStatusDot"
import { useRemoteState } from "./useRemoteState"

/**
 * After a divider, the toolbar's remote control: a labelled button with
 * its status and a lock (it's end-to-end encrypted), opening a popover to
 * sign in, turn it on, get the phone page and pair phones. Only in the
 * desktop app.
 */
export function RemoteControlButton() {
  const account = useAccountState()
  const remote = useRemoteState()
  if (!account || !remote) return null

  return (
    <>
      <Separator orientation="vertical" className="mx-1 my-2" />
      <Popover>
        <PopoverTrigger
          render={
            <Button
              size="xs"
              variant="ghost"
              className="[-webkit-app-region:no-drag]"
            />
          }
        >
          <RemoteStatusDot
            status={account.user && remote.enabled ? remote.status : "off"}
          />
          Remote kontrol
          <LockKeyhole aria-label="End-to-end encrypted" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80">
          <RemoteControlPanel account={account} remote={remote} />
        </PopoverContent>
      </Popover>
    </>
  )
}
