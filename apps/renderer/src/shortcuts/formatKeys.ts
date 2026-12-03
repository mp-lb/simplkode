import { isMac } from "./isMac"

const names: Record<string, { mac: string; other: string }> = {
  mod: { mac: "⌘", other: "Ctrl" },
  ctrl: { mac: "⌃", other: "Ctrl" },
  alt: { mac: "⌥", other: "Alt" },
  shift: { mac: "⇧", other: "Shift" },
  meta: { mac: "⌘", other: "Meta" },
  slash: { mac: "/", other: "/" },
  comma: { mac: ",", other: "," },
  bracketleft: { mac: "[", other: "[" },
  bracketright: { mac: "]", other: "]" },
  enter: { mac: "↵", other: "Enter" },
  escape: { mac: "Esc", other: "Esc" },
  tab: { mac: "Tab", other: "Tab" },
  up: { mac: "↑", other: "↑" },
  down: { mac: "↓", other: "↓" },
}

/**
 * A shortcut's keys as labels for this platform, one list per alternative:
 * `"mod+n,f2"` is `[["⌘", "N"], ["F2"]]` on macOS.
 */
export function formatKeys(keys: string, mac = isMac()): string[][] {
  return keys.split(",").map((combo) =>
    combo.split("+").map((key) => {
      const name = names[key]
      if (name) return mac ? name.mac : name.other
      return key.length === 1 ? key.toUpperCase() : key
    })
  )
}
