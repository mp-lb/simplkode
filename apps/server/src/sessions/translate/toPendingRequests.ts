import { RequestId, type PendingRequest } from "@mp-lb/simplcode-sessions";
import type { OrchestrationV2ThreadProjection } from "@mp-lb/simplcode-contracts";
import { approvalTitles } from "./approvalTitles.ts";
import { toApprovalOptions } from "./toApprovalOptions.ts";

/**
 * The requests the agent waits on the user for. Requests whose agent process
 * is gone can't be answered, so they are left out.
 */
export const toPendingRequests = (
  projection: Pick<
    OrchestrationV2ThreadProjection,
    "runtimeRequests" | "turnItems"
  >,
): PendingRequest[] =>
  projection.runtimeRequests.flatMap((request): PendingRequest[] => {
    if (
      request.status !== "pending" ||
      request.responseCapability.type !== "live"
    )
      return [];
    const id = RequestId.make(request.id);

    if (request.kind === "user_input") {
      const item = projection.turnItems.findLast(
        (candidate) =>
          candidate.type === "user_input_request" &&
          candidate.requestId === request.id,
      );
      if (item?.type !== "user_input_request") return [];
      return [
        {
          type: "questions",
          id,
          questions: item.questions.map((question) => ({
            id: question.id,
            header: question.header,
            question: question.question,
            options: question.options.map((option) => ({
              label: option.label,
              description: option.description,
            })),
            multiSelect: question.multiSelect ?? false,
            allowCustom: question.allowCustomAnswer ?? true,
          })),
        },
      ];
    }

    if (request.kind === "auth_refresh" || request.kind === "dynamic_tool_call")
      return [];
    const item = projection.turnItems.findLast(
      (candidate) =>
        candidate.type === "approval_request" &&
        candidate.requestId === request.id,
    );
    const approval = item?.type === "approval_request" ? item : undefined;
    return [
      {
        type: "approval",
        id,
        title: approvalTitles[request.kind],
        detail: approval?.prompt ?? approval?.reason ?? null,
        options: toApprovalOptions(approval?.options),
      },
    ];
  });
