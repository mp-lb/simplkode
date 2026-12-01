import { useAtom } from "jotai"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { formatKeys } from "./formatKeys"
import { type ShortcutArea, shortcuts } from "./shortcuts"

const areas: ReadonlyArray<{ area: ShortcutArea; title: string }> = [
  { area: "chats", title: "Chats" },
  { area: "app", title: "App" },
]

/** Lists every keyboard shortcut, grouped by where it works. */
export function ShortcutsDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)

  return (
    <Dialog
      open={open === "shortcuts"}
      onOpenChange={(next) => setOpen(next ? "shortcuts" : null)}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
        </DialogHeader>
        {areas.map(({ area, title }) => (
          <section key={area} className="flex flex-col gap-1">
            <h3 className="text-muted-foreground">{title}</h3>
            {Object.values(shortcuts)
              .filter((shortcut) => shortcut.area === area)
              .map((shortcut) => (
                <div
                  key={shortcut.description}
                  className="flex items-center justify-between gap-4"
                >
                  <span>{shortcut.description}</span>
                  <span className="flex items-center gap-1 text-muted-foreground">
                    {formatKeys(
                      "shownKeys" in shortcut
                        ? shortcut.shownKeys
                        : shortcut.keys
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
