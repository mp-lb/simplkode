/**
 * Any CSS color (such as oklch, which Electron can't read) as #rrggbb,
 * by painting it on a canvas.
 */
export function toHexColor(cssColor: string): string | undefined {
  const context = document.createElement("canvas").getContext("2d")
  if (!context) return undefined

  context.fillStyle = cssColor
  context.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data

  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`
}
