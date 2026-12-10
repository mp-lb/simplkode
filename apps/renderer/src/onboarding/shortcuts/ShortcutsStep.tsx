import { useAtom } from "jotai"
import { shortcutSchemeAtom } from "../../shortcuts/shortcutSchemeAtom"
import { shortcutSchemeOptions } from "../../shortcuts/shortcutSchemeOptions"
import { StepActions } from "../StepActions"
import { ShortcutSchemeColumn } from "./ShortcutSchemeColumn"

/**
 * The shortcut schemes side by side, every key showing, to pick one.
 * The pick is saved as it's made.
 */
export function ShortcutsStep({ onDone }: { onDone: () => void }) {
  const [scheme, setScheme] = useAtom(shortcutSchemeAtom)

  return (
    <div className="flex flex-col gap-4">
      <div
        role="radiogroup"
        aria-label="Keyboard shortcuts"
        className="grid items-start gap-2 sm:grid-cols-2"
      >
        {shortcutSchemeOptions.map(({ value }) => (
          <ShortcutSchemeColumn
            key={value}
            scheme={value}
            selected={scheme === value}
            onSelect={() => setScheme(value)}
          />
        ))}
      </div>
      <StepActions onContinue={onDone} />
    </div>
  )
}
