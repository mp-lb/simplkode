/**
 * A CSS color expression (such as a theme variable) resolved against the
 * current theme, by painting it on a throwaway element.
 */
export function readCssColor(expression: string): string {
  const probe = document.createElement("div")
  probe.style.backgroundColor = expression
  document.body.append(probe)
  const color = getComputedStyle(probe).backgroundColor
  probe.remove()
  return color
}
