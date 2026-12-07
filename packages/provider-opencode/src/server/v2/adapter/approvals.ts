import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import type { EngineUserInputQuestion, ProviderApprovalDecision } from "@mp-lb/simplkode-contracts";
import type { NativeForm } from "./sessionState.ts";
import { text } from "./fields.ts";

// Rejection without a message stops the whole execution, meaning Cancel.
export const DECLINED = "The user declined this request.";

export const DISMISSED = "The user dismissed this question. Continue without an answer.";

// Steer before decline; otherwise the model sees only Unable to execute command and retries.
export const declinedNote = (action: string, resources: ReadonlyArray<string>) =>
  `The user declined the ${action} request${resources.length === 0 ? "" : ` (${resources.join(", ")})`}. Do not retry it; continue without it or ask the user how to proceed.`;

export const sessionGrantLabel = (action: string, save: ReadonlyArray<string>) =>
  save.every((pattern) => pattern === "*")
    ? `Allow every ${action} request this session`
    : `Allow ${save.join(", ")} this session`;

export const formQuestions = (
  form: NativeForm,
):
  | { readonly questions: ReadonlyArray<EngineUserInputQuestion> }
  | { readonly unsupported: string } => {
  const questions: Array<EngineUserInputQuestion> = [];
  for (const [index, field] of form.fields.entries()) {
    if (field.type === "external") return { unsupported: "a link to open" };
    if (field.type !== "string" && field.type !== "multiselect") {
      return { unsupported: `a ${field.type} value` };
    }
    if (field.hidden === true) return { unsupported: "a hidden field" };
    if ((field.when?.length ?? 0) > 0) return { unsupported: "a field that depends on another" };
    const header = text(field.title, `Question ${index + 1}`);
    const options = (field.options ?? []).map((option) => {
      const label = text(option.label, text(option.value, "Option"));
      return { label, description: text(option.description, label), value: option.value };
    });
    questions.push({
      id: field.key,
      header,
      question: text(field.description, header),
      options,
      multiSelect: field.type === "multiselect",
      allowCustomAnswer: field.custom === true || options.length === 0,
      ...(field.required === true || (field.type === "multiselect" && (field.minItems ?? 0) > 0)
        ? { required: true }
        : {}),
    });
  }
  return { questions };
};

export const formAnswer = (form: NativeForm, answers: Readonly<Record<string, unknown>>) => {
  const answer: Record<string, string | ReadonlyArray<string>> = {};
  for (const field of form.fields) {
    const raw = answers[field.key];
    const values = (Array.isArray(raw) ? raw : [raw]).filter(
      (value): value is string => typeof value === "string" && value.trim().length > 0,
    );
    // An explicit empty list answers an optional multiselect with "none".
    if (field.type === "multiselect" && (Array.isArray(raw) || values.length > 0)) {
      answer[field.key] = values;
    } else if (values.length > 0) {
      answer[field.key] = values.join(", ");
    }
  }
  return answer;
};

export const approves = (decision: ProviderApprovalDecision) =>
  decision === "accept" || decision === "acceptForSession" || decision === "acceptAlways";

export const permissionGone = {
  PermissionNotFoundError: () => Effect.void,
  SessionNotFoundError: () => Effect.void,
};

export const formGone = {
  FormNotFoundError: () => Effect.void,
  FormAlreadySettledError: () => Effect.void,
  SessionNotFoundError: () => Effect.void,
};

export const REQUEST_REPLY_TIMEOUT = "10 seconds";

export const deliver = <E>(answer: Effect.Effect<void, E>) =>
  answer.pipe(
    Effect.retry({ times: 1 }),
    Effect.timeout(REQUEST_REPLY_TIMEOUT),
    Effect.exit,
    Effect.map(Exit.isSuccess),
  );
