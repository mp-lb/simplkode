import { getDesktop } from "../getDesktop"
import { readCssColor } from "./readCssColor"
import { toHexColor } from "./toHexColor"

/** Paints the system's window buttons in the toolbar's current colors. */
export function syncTitleBarColors() {
  const desktop = getDesktop()
  if (!desktop) return

  const color = toHexColor(readCssColor("var(--toolbar)"))
  const symbolColor = toHexColor(getComputedStyle(document.body).color)

  if (color && symbolColor) desktop.titleBar.setColors({ color, symbolColor })
}
