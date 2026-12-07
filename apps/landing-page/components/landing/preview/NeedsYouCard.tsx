import { cn } from "@/lib/utils"

import { CardHeading } from "./CardHeading"
import { FloatingCard } from "./FloatingCard"
import { StatusBadge } from "./StatusBadge"

export function NeedsYouCard({ className }: { className?: string }) {
  return (
    <FloatingCard className={cn("w-[284px]", className)}>
      <CardHeading>
        opencode
        <StatusBadge tone="warning">Needs you</StatusBadge>
      </CardHeading>
      <p className="mt-3 text-[14px] font-medium">Fix flaky e2e tests</p>
      <p className="mt-2 font-mono text-[11px] leading-relaxed text-muted-foreground">
        Two tests time out on CI only. Raise the timeout or mock the clock?
      </p>
      <div className="mt-3 grid grid-cols-[1fr_1.1fr] gap-2 font-mono text-[11px]">
        <span className="bg-primary py-1.5 text-center text-primary-foreground">
          Steer
        </span>
        <span className="border border-input py-1.5 text-center">Snooze</span>
      </div>
    </FloatingCard>
  )
}
