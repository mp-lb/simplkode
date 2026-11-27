import type {
  EnvironmentId,
  ProviderApprovalDecision,
  RuntimeRequestId,
  ThreadId,
} from "@mp-lb/simplcode-contracts"
import { useState } from "react"
import { useOrchestrationCommand } from "~/state/use-orchestration-command"
import { threadEnvironment } from "~/state/threads"

/** Answers approval requests; tracks which answers are in flight. */
export function useRespondToApproval(
  environmentId: EnvironmentId,
  threadId: ThreadId
) {
  const respondToApproval = useOrchestrationCommand(
    threadEnvironment.respondToApproval,
    {
      reportFailure: false,
    }
  )
  const [responding, setResponding] = useState<ReadonlySet<RuntimeRequestId>>(
    new Set()
  )

  const respond = async (
    requestId: RuntimeRequestId,
    decision: ProviderApprovalDecision
  ) => {
    setResponding((current) => new Set(current).add(requestId))

    try {
      const result = await respondToApproval({
        environmentId,
        input: { threadId, requestId, decision },
      })

      return result._tag === "Success"
    } finally {
      setResponding((current) => {
        const next = new Set(current)

        next.delete(requestId)

        return next
      })
    }
  }

  return { respond, responding }
}
