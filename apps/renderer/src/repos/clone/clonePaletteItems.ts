import type { PaletteItem } from "../../palette/PaletteItem"

/** The palette's clone command: pick repos missing from this machine to clone. */
export function clonePaletteItems(
  open: () => void
): ReadonlyArray<PaletteItem> {
  return [
    {
      id: "git-clone-missing-repos",
      title: "Git clone",
      keywords: ["clone", "missing", "repos", "download", "checkout"],
      source: "command",
      subtitle: "Clone repos missing from this machine",
      binding: null,
      run: open,
    },
  ]
}
