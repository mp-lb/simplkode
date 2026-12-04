import { useAtom, useAtomValue } from "jotai"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { shortcutBinding } from "./shortcutBinding"
import { ShortcutKeys } from "./ShortcutKeys"
import { shortcutAreas } from "./shortcutAreas"
import { type ShortcutId, shortcuts } from "./shortcuts"
import { shortcutSchemeAtom } from "./shortcutSchemeAtom"
import { shortcutSchemes } from "./shortcutSchemes"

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
      </DialogContent>
    </Dialog>
  )
}
