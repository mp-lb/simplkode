import { Check, Copy } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"

/** A command for the user to run themselves, with a button to copy it. */
export function CommandToRun({
  command,
  opened,
}: {
  command: string
  opened: boolean
}) {
  const [copied, setCopied] = useState(false)

  return (
    <div className="flex flex-col gap-1">
      <p className="text-muted-foreground">
        {opened
          ? "A terminal window opened running:"
          : "Run this in a terminal:"}
      </p>
      <div className="flex items-center gap-1 border bg-muted px-2 py-1">
        <code className="min-w-0 flex-1 truncate font-mono">{command}</code>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label="Copy command"
          onClick={() => {
            void navigator.clipboard.writeText(command)
            setCopied(true)
          }}
        >
          {copied ? <Check /> : <Copy />}
        </Button>
      </div>
    </div>
  )
}
