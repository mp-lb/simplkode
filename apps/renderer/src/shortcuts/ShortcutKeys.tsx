import type { ShortcutBinding } from "./shortcuts"
import { formatKeys } from "./formatKeys"

/** A shortcut's keys as key caps, with "or" between alternatives. */
export function ShortcutKeys({ binding }: { binding: ShortcutBinding }) {
  return (
    <span className="flex items-center gap-1 text-muted-foreground">
      {formatKeys(binding.shownKeys ?? binding.keys).map((combo, index) => (
        <span key={index} className="flex items-center gap-1">
          {index > 0 ? <span>or</span> : null}
          {combo.map((key) => (
            <kbd
              key={key}
              className="min-w-5 border px-1 text-center font-sans text-foreground"
            >
              {key}
            </kbd>
          ))}
        </span>
      ))}
    </span>
  )
}
