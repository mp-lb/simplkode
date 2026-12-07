import type { ComponentProps } from "react"
import { cn } from "cn"

/**
 * The message box's outline, shared by every composer: a form that shows
 * corner marks while the cursor is in its text box.
 */
export function ComposerFrame({ className, ...props }: ComponentProps<"form">) {
  return (
    <form
      className={cn(
        "corner-marks flex flex-col border bg-background has-[textarea:focus]:[--corner-on:1] dark:bg-input/30",
        className
      )}
      {...props}
    />
  )
}
