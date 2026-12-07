import type { PendingRequest, RequestResponse } from "@mp-lb/simplkode-sessions"
import { ApprovalCard } from "./ApprovalCard"
import { QuestionCard } from "./QuestionCard"

/** The card for something the agent is waiting on the user for. */
export function PendingRequestCard({
  request,
  responding,
  onRespond,
}: {
  request: PendingRequest
  responding: boolean
  onRespond: (response: RequestResponse) => void
}) {
  return request.type === "approval" ? (
    <ApprovalCard
      key={request.id}
      request={request}
      responding={responding}
      onRespond={(decision) => onRespond({ type: "approval", decision })}
    />
  ) : (
    <QuestionCard
      key={request.id}
      request={request}
      responding={responding}
      onAnswer={(answers) => onRespond({ type: "questions", answers })}
    />
  )
}
