# Subagents

A harness's own subagents and delegated tasks (child threads simplkode runs for an agent's `delegate_task`).

- `delegatedTaskCommands.ts`: requesting a task, follow-ups to a subagent, wake policy and resolving completion deliveries.
- `delegatedCompletionDelivery.ts`: delivering a finished task's result to its parent, which wakes it (and `notification.delivery.accept`).
- `delegatedTaskFinalization.ts`: recording a task's result when its child's run ends, and releasing its session.
- `delegatedTaskRecovery.ts`: recovering tasks after a restart, and cancelling a task.
- `subagentStopping.ts`: ending native subagent trees, cancelling orphaned tasks, and `subagent.stop`.
- `delegatedTaskHelpers.ts` and `NotificationMailbox` hold the shared rules.
