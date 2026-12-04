import { useEffect, useRef } from "react"

/** A command's output, scrolled to its latest lines. */
export function RunOutput({ output }: { output: string }) {
  const ref = useRef<HTMLPreElement>(null)

  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight })
  }, [output])

  return (
    <details className="text-muted-foreground">
      <summary className="cursor-pointer">Output</summary>
      <pre
        ref={ref}
        className="mt-1 max-h-48 overflow-auto border bg-muted p-2 font-mono text-[11px] whitespace-pre-wrap"
      >
        {output}
      </pre>
    </details>
  )
}
