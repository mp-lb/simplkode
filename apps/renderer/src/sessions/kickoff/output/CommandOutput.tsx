import { OutputBoundary } from "./OutputBoundary"
import { toPlainOutput } from "./toPlainOutput"
import { useStickToBottom } from "./useStickToBottom"

function OutputLog({ output }: { output: string }) {
  const { box, onScroll } = useStickToBottom<HTMLPreElement>(output)

  return (
    <pre
      ref={box}
      onScroll={onScroll}
      aria-label="Command output"
      className="max-h-64 overflow-auto bg-muted px-3 py-2 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap"
    >
      {output ? toPlainOutput(output) : "No output yet."}
    </pre>
  )
}

/**
 * What a command printed (stdout and stderr, as they came), in a box that
 * follows new output like a terminal. It isn't interactive. If the output
 * can't be shown, it says so and nothing else is affected.
 */
export function CommandOutput({ output }: { output: string }) {
  return (
    <OutputBoundary>
      <OutputLog output={output} />
    </OutputBoundary>
  )
}
