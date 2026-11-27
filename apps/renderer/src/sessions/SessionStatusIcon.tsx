import type { SessionStatus } from "@mp-lb/simplcode-session"
import { CircleAlertIcon, LoaderIcon } from "lucide-react"

export function SessionStatusIcon({ status }: { status: SessionStatus }) {
  if (status === "running")
    return <LoaderIcon aria-label="Working" className="animate-spin" />
  if (status === "error")
    return <CircleAlertIcon aria-label="Error" className="text-destructive" />
  return null
}
