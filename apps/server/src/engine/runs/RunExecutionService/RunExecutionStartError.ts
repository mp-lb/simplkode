import * as Schema from "effect/Schema";
import { CommandId } from "@mp-lb/simplkode-contracts";

export class RunExecutionStartError extends Schema.TaggedError<RunExecutionStartError>()(
  "RunExecutionStartError",
  {
    commandId: CommandId,
    runId: Schema.String,
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed to start engine run execution ${this.runId}.`;
  }
}
