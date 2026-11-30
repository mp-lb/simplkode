import { getDesktop } from "../getDesktop"
import { toHexColor } from "./toHexColor"

/** Paints the system's window buttons in the toolbar's current colors. */
export function syncTitleBarColors() {
  const desktop = getDesktop()
  if (!desktop) return

  const style = getComputedStyle(document.body)
  const color = toHexColor(style.backgroundColor)
  const symbolColor = toHexColor(style.color)

  if (color && symbolColor) desktop.titleBar.setColors({ color, symbolColor })
}
