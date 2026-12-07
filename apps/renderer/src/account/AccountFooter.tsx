import type { AccountState } from "@mp-lb/simplkode-core"
import { Button } from "@/components/ui/button"
import { getDesktop } from "../getDesktop"

/** Who's signed in to MAP Lab, and signing out. */
export function AccountFooter({
  user,
}: {
  user: NonNullable<AccountState["user"]>
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-t pt-2 text-xs text-muted-foreground">
      <span className="truncate">
        MAP Lab: {user.email ?? user.name ?? user.id}
      </span>
      <Button
        size="xs"
        variant="ghost"
        onClick={() => void getDesktop()?.account?.signOut()}
      >
        Sign out
      </Button>
    </div>
  )
}
