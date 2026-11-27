import type {
  ApprovalDecision,
  ApprovalRequest,
} from "@mp-lb/simplcode-sessions"
import { ShieldAlert } from "lucide-react"
import { Button } from "@/components/ui/button"

/** An approval the agent is waiting on, with its answers. */
export function ApprovalCard({
  request,
  responding,
  onRespond,
}: {
  request: ApprovalRequest
  responding: boolean
  onRespond: (decision: ApprovalDecision) => void
}) {
  return (
    <section
      aria-label="Approval request"
      className="flex flex-col gap-2 border border-amber-500/50 bg-amber-500/5 p-3 text-sm"
    >
      <h2 className="flex items-center gap-2 font-medium">
        <ShieldAlert className="size-4 text-amber-600" />
        {request.title}
      </h2>
      {request.detail ? (
        <pre className="max-h-48 overflow-auto bg-muted p-2 font-mono text-xs whitespace-pre-wrap">
          {request.detail}
        </pre>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        {request.options.map((option) => (
          <Button
            key={option.decision}
            type="button"
            size="sm"
            variant={option.decision === "allow" ? "default" : "outline"}
            title={option.warning ?? undefined}
            disabled={responding}
            onClick={() => onRespond(option.decision)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </section>
  )
}
