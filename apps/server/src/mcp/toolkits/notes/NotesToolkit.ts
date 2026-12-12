import { NOTES_MAX_LENGTH } from "@mp-lb/simplkode-app";
import { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import { Tool, Toolkit } from "effect/ai";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import { NotesResult } from "./NotesResult.ts";
import { WriteNotesInput } from "./WriteNotesInput.ts";

const dependencies = [McpInvocationContext.McpInvocationContext];

const ReadNotesTool = Tool.make("read_notes", {
  description:
    "Read this chat's notes: the user's short private notes shown under the chat's header in simplkode.",
  parameters: Tool.EmptyParams,
  success: NotesResult,
  failure: OrchestratorMcpFailure,
  failureMode: "return",
  dependencies,
})
  .annotate(Tool.Title, "Read this chat's notes")
  .annotate(Tool.Readonly, true)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, true)
  .annotate(Tool.OpenWorld, false);

const WriteNotesTool = Tool.make("write_notes", {
  description: `Replace this chat's notes (shown under its header in simplkode) when the user asks you to change them. Notes are Markdown: links ([text](url)) are clickable and open with the system's handler, including apps' own schemes such as agent-browser://; bold, italics and code render too, other blocks show as plain text. At most ${NOTES_MAX_LENGTH} characters; read them first to keep what's there. Empty clears them.`,
  parameters: WriteNotesInput,
  success: NotesResult,
  failure: OrchestratorMcpFailure,
  failureMode: "return",
  dependencies,
})
  .annotate(Tool.Title, "Write this chat's notes")
  .annotate(Tool.Destructive, true)
  .annotate(Tool.Idempotent, true)
  .annotate(Tool.OpenWorld, false);

export const NotesToolkit = Toolkit.make(ReadNotesTool, WriteNotesTool);
