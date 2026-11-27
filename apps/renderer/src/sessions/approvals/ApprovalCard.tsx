import type { ProviderApprovalDecision } from "@mp-lb/simplcode-contracts"
import { ShieldAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { PendingApproval } from "~/session-logic"
import { approvalTitles } from "./approvalTitles"
import { defaultApprovalOptions } from "./defaultApprovalOptions"

/** An approval the agent is waiting on, with its answers. */
export function ApprovalCard({
  approval,
  responding,
  disabled = false,
  onRespond,
}: {
  approval: PendingApproval
  responding: boolean
  disabled?: boolean
  onRespond: (decision: ProviderApprovalDecision) => void
}) {
  const live = approval.responseCapability === "live"
  const options = approval.options ?? defaultApprovalOptions

  return (
    <section
      aria-label="Approval request"
      className="flex flex-col gap-2 border border-amber-500/50 bg-amber-500/5 p-3 text-sm"
    >
      <h2 className="flex items-center gap-2 font-medium">
        <ShieldAlert className="size-4 text-amber-600" />
        {approvalTitles[approval.requestKind]}
      </h2>
      {approval.detail ? (
        <pre className="max-h-48 overflow-auto bg-muted p-2 font-mono text-xs whitespace-pre-wrap">
          {approval.detail}
        </pre>
      ) : null}
      {approval.reason ? (
        <p className="text-xs text-muted-foreground">{approval.reason}</p>
      ) : null}
      {live ? (
        <div className="flex flex-wrap justify-end gap-2">
          {options.map((option) => (
            <Button
              key={option.decision}
              type="button"
              size="sm"
              variant={option.decision === "accept" ? "default" : "outline"}
              title={option.warning}
              disabled={disabled || responding}
              onClick={() => onRespond(option.decision)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      ) : (
        <p className="text-xs text-amber-700">
          The agent's process is gone. Stop the run and send a new message.
        </p>
      )}
    </section>
  )
}
