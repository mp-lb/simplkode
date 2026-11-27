import type { SessionItem } from "@mp-lb/simplcode-session"
import { CheckIcon, LoaderIcon, XIcon } from "lucide-react"
import { summarizeToolInput } from "./summarizeToolInput"

type ToolCall = Extract<SessionItem, { kind: "tool_call" }>

const maxOutputLength = 4000

const statusIcons = {
  running: <LoaderIcon aria-label="Running" className="size-3 animate-spin" />,
  completed: <CheckIcon aria-label="Done" className="size-3" />,
  failed: <XIcon aria-label="Failed" className="size-3 text-destructive" />,
}

/** A compact, expandable row for one tool call. */
export function ToolCallItem({ item }: { item: ToolCall }) {
  const summary = summarizeToolInput(item.input)

  const output =
    item.output && item.output.length > maxOutputLength
      ? `${item.output.slice(0, maxOutputLength)}\n…`
      : item.output

  return (
    <details className="group text-xs text-muted-foreground">
      <summary className="flex cursor-pointer list-none items-center gap-2 py-0.5 hover:text-foreground">
        {statusIcons[item.status]}
        <span className="font-medium text-foreground">{item.name}</span>
        <span className="truncate font-mono">{summary}</span>
      </summary>
      <div className="mt-1 flex flex-col gap-1 border-l pl-3">
        <pre className="overflow-x-auto font-mono whitespace-pre-wrap">
          {JSON.stringify(item.input, null, 2)}
        </pre>
        {output ? (
          <pre className="max-h-64 overflow-auto border-t pt-1 font-mono whitespace-pre-wrap">
            {output}
          </pre>
        ) : null}
      </div>
    </details>
  )
}
