import type { ComponentProps } from "react"
import { Textarea } from "@/components/ui/textarea"

/** The message box's text box: the same text size and padding as a sent message. */
export function ComposerTextarea(props: ComponentProps<typeof Textarea>) {
  return (
    <Textarea
      aria-label="Message"
      className="max-h-60 min-h-12 resize-none border-0 px-3 py-2 text-sm shadow-none focus-visible:ring-0 md:text-sm dark:bg-transparent"
      {...props}
    />
  )
}
