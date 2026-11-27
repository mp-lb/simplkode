import type { Access } from "@mp-lb/simplcode-sessions"
import {
  LockIcon,
  type LucideIcon,
  PenLineIcon,
  ShieldCheckIcon,
  ShieldOffIcon,
} from "lucide-react"

/** How each access level is shown. */
export const accessOptions: Record<
  Access,
  { label: string; description: string; icon: LucideIcon }
> = {
  ask: {
    label: "Supervised",
    description: "Ask before commands and file changes.",
    icon: LockIcon,
  },
  edits: {
    label: "Auto-accept edits",
    description: "Change files freely, ask before other actions.",
    icon: PenLineIcon,
  },
  auto: {
    label: "Auto",
    description:
      "The provider approves routine actions and asks about the rest.",
    icon: ShieldCheckIcon,
  },
  full: {
    label: "Full access",
    description: "Run commands and change files without asking.",
    // An open lock reads like a closed one at small sizes; a crossed shield doesn't.
    icon: ShieldOffIcon,
  },
}
