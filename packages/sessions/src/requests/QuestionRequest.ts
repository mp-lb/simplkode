import * as Schema from "effect/Schema";
import { Question } from "./Question.ts";
import { RequestId } from "./RequestId.ts";

/** The agent asks the user one or more questions before it carries on. */
export const QuestionRequest = Schema.Struct({
  type: Schema.Literal("questions"),
  id: RequestId,
  questions: Schema.Array(Question),
});
export type QuestionRequest = typeof QuestionRequest.Type;
