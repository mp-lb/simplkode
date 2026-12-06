import { dotmSquareComponents } from "@/components/ui-states/dotm-squares"
import type { DotmSquareComponent } from "@/components/ui-states/dotm-squares"

/** The same dot-matrix loader for the same key, every time. */
export function dotmSquareFor(key: string): DotmSquareComponent {
  let hash = 0

  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) | 0

  const index = Math.abs(hash) % dotmSquareComponents.length

  return dotmSquareComponents[index] ?? dotmSquareComponents[0]
}
