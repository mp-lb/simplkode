import { getDevBuild } from "../getDevBuild"

/** Marks a development build in the toolbar, so it can't be mistaken for the installed app. */
export function DevBadge() {
  if (!getDevBuild()) return null

  return (
    <span
      role="note"
      aria-label="Development build"
      className="flex h-5 shrink-0 items-center bg-amber-500 px-1.5 text-[11px] leading-none font-semibold tracking-wide text-neutral-950"
    >
      DEV
    </span>
  )
}
