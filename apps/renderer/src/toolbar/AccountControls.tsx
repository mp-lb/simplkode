import { CircleUserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { AccountFooter } from "../account/AccountFooter"
import { AccountSignIn } from "../account/AccountSignIn"
import { useFleetState } from "../fleet/useFleetState"
import { DevicesPanel } from "../remote/DevicesPanel"
import { RemoteStatusDot } from "../remote/RemoteStatusDot"
import { SettingsSyncButton } from "./SettingsSyncButton"

export function AccountControls() {
  const state = useFleetState()
  if (!state) return null
  const { user } = state.account
  const label = user ? user.name || user.email || "Account" : "Sign in"

  return (
    <>
      <Separator orientation="vertical" className="mx-1 my-2" />
      <Popover>
        <PopoverTrigger
          render={
            <Button
              size="xs"
              variant="ghost"
              title={label}
              className="min-w-6 [-webkit-app-region:no-drag]"
            />
          }
        >
          <CircleUserRound />
          <span className="max-w-28 truncate max-[1150px]:sr-only">
            {label}
          </span>
        </PopoverTrigger>
        <PopoverContent align="end">
          <span className="font-medium">MAP Lab account</span>
          {user ? (
            <AccountFooter user={user} />
          ) : (
            <AccountSignIn
              state={state.account}
              reason="Sign in to connect your devices and sync settings across your computers."
            />
          )}
        </PopoverContent>
      </Popover>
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
          Devices
          {state.newDevices.length > 0 ? (
            <span
              aria-label="New devices"
              className="size-1.5 rounded-full bg-primary"
            />
          ) : null}
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="max-h-[var(--available-height)] w-96 max-w-[95vw] overflow-y-auto p-4"
        >
          <DevicesPanel key={user?.id} state={state} />
        </PopoverContent>
      </Popover>
      <SettingsSyncButton key={user?.id} state={state} />
    </>
  )
}
