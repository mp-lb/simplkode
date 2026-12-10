import { cn } from "@/lib/utils"
import { shortcutAreas } from "./shortcutAreas"
import { shortcutBinding } from "./shortcutBinding"
import { ShortcutKeys } from "./ShortcutKeys"
import { type ShortcutId, shortcuts } from "./shortcuts"
import type { ShortcutScheme } from "./shortcutSchemes"

/** The keyboard shortcuts in `scheme`, grouped by where they work. */
export function ShortcutList({
  scheme,
  className,
}: {
  scheme: ShortcutScheme
  className?: string
}) {
  const bound = (Object.keys(shortcuts) as ShortcutId[]).flatMap((id) => {
    const binding = shortcutBinding(id, scheme)
    return binding ? [{ ...shortcuts[id], binding }] : []
  })

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {shortcutAreas
        .filter(({ area }) => bound.some((s) => s.area === area))
        .map(({ area, title }) => (
          <section key={area} className="flex flex-col gap-1">
            <h3 className="text-muted-foreground">{title}</h3>
            {bound
              .filter((shortcut) => shortcut.area === area)
              .map((shortcut) => (
                <div
                  key={shortcut.description}
                  className="flex items-center justify-between gap-4"
                >
                  <span>{shortcut.description}</span>
                  <ShortcutKeys binding={shortcut.binding} />
                </div>
              ))}
          </section>
        ))}
    </div>
  )
}
