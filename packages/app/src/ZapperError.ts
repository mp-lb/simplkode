import * as Schema from "effect/Schema";

/**
 * Why a Zapper call failed:
 * - `disabled`: the Zapper integration isn't enabled;
 * - `not_found`: the session doesn't have that repo, or it has no zap file;
 * - `invalid`: unknown service, task, parameter or link;
 * - `failed`: Zapper or opening the link failed, with its message.
 */
export class ZapperError extends Schema.TaggedError<ZapperError>()(
  "ZapperError",
  {
    reason: Schema.Literals(["disabled", "not_found", "invalid", "failed"]),
    message: Schema.String,
  },
) {}
