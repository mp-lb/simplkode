import { useAtom } from "jotai"
import { shortcutSchemeAtom } from "../shortcuts/shortcutSchemeAtom"
import {
  type ShortcutScheme,
  shortcutSchemes,
} from "../shortcuts/shortcutSchemes"
import { SchemeCard } from "./SchemeCard"

const schemes: ReadonlyArray<ShortcutScheme> = ["pro", "simple"]

/** Picks the keyboard shortcut scheme. */
export function ShortcutsStep() {
  const [scheme, setScheme] = useAtom(shortcutSchemeAtom)

  return (
    <div
      role="radiogroup"
      aria-label="Keyboard shortcuts"
      className="grid gap-3 sm:grid-cols-2"
    >
      {schemes.map((id) => (
        <SchemeCard
          key={id}
          scheme={id}
          label={shortcutSchemes[id].label}
          description={shortcutSchemes[id].description}
          selected={scheme === id}
          onSelect={() => setScheme(id)}
        />
      ))}
    </div>
  )
}
