import { useAtom, useAtomValue } from "jotai"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { formatKeys } from "./formatKeys"
import { shortcutBinding } from "./shortcutBinding"
import { type ShortcutArea, type ShortcutId, shortcuts } from "./shortcuts"
import { shortcutSchemeAtom } from "./shortcutSchemeAtom"
import { shortcutSchemes } from "./shortcutSchemes"

const areas: ReadonlyArray<{ area: ShortcutArea; title: string }> = [
  { area: "chats", title: "Chats" },
  { area: "app", title: "App" },
]

/** Lists the keyboard shortcuts in the scheme that's on, grouped by where they work. */
export function ShortcutsDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)
  const scheme = useAtomValue(shortcutSchemeAtom)

  const bound = (Object.keys(shortcuts) as ShortcutId[]).flatMap((id) => {
    const binding = shortcutBinding(id, scheme)
    return binding ? [{ ...shortcuts[id], binding }] : []
  })

  return (
    <Dialog
      open={open === "shortcuts"}
      onOpenChange={(next) => setOpen(next ? "shortcuts" : null)}
    >
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>
            {shortcutSchemes[scheme].label} shortcuts. Change them in settings.
          </DialogDescription>
        </DialogHeader>
        {areas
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
                    <span className="flex items-center gap-1 text-muted-foreground">
                      {formatKeys(
                        shortcut.binding.shownKeys ?? shortcut.binding.keys
                      ).map((combo, index) => (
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
                  </div>
                ))}
            </section>
          ))}
      </DialogContent>
    </Dialog>
  )
}
