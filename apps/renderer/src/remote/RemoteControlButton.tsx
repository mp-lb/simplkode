import { LockKeyhole } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { useFleetState } from "../fleet/useFleetState"
import { RemoteControlPanel } from "./RemoteControlPanel"
import { RemoteStatusDot } from "./RemoteStatusDot"

/**
 * After a divider, the toolbar's remote control: a labelled button with
 * its status and a lock (it's end-to-end encrypted), opening a popover to
 * sign in (which joins the fleet), see the account's devices and get the
 * phone page.
 */
export function RemoteControlButton() {
  const state = useFleetState()
  if (!state) return null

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
          <RemoteStatusDot status={state.relay} />
          Remote kontrol
          <LockKeyhole aria-label="End-to-end encrypted" />
          {state.newDevices.length > 0 ? (
            <span
              aria-label="New devices"
              className="size-1.5 rounded-full bg-primary"
            />
          ) : null}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80">
          <RemoteControlPanel state={state} />
        </PopoverContent>
      </Popover>
    </>
  )
}
