/**
 * A user message that marks its run as a monitor update or a delegated-completion wake. Only
 * migration 101 uses it, for the partial index it created; nothing reads that index any more.
 */
export const DELEGATED_TASK_MESSAGE_CONDITION = `role = 'user' AND json_valid(payload_json) AND (
  json_extract(payload_json, '$.notification.source.kind') = 'monitor'
  OR json_extract(payload_json, '$.delegatedCompletion') IS NOT NULL
)`;
