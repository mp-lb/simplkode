import { cn } from "@/lib/utils"

/**
 * Classes for a sidebar row's corner marks, which set the selected row apart
 * from a hovered one (both share the same background).
 */
export function rowCornerMarks(selected: boolean) {
  return cn(
    "corner-marks [--corner-gap:2px] [--corner-length:6px]",
    selected && "[--corner-on:1]"
  )
}
