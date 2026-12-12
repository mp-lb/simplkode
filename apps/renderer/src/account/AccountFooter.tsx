import type { FleetState } from "@mp-lb/simplkode-app"
import { Button } from "@/components/ui/button"
import { useFleetCalls } from "../fleet/useFleetCalls"

/** Who's signed in to MAP Lab, and signing out (which leaves the fleet). */
export function AccountFooter({
  user,
}: {
  user: NonNullable<FleetState["account"]["user"]>
}) {
  const { signOut } = useFleetCalls()

  return (
    <div className="flex items-center justify-between gap-2 border-t pt-2 text-xs text-muted-foreground">
      <span className="truncate">
        MAP Lab: {user.email ?? user.name ?? user.id}
      </span>
      <Button size="xs" variant="ghost" onClick={signOut}>
        Sign out
      </Button>
    </div>
  )
}
