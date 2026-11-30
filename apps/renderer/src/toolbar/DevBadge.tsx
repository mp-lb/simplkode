import { getDevBuild } from "../getDevBuild"

/** Marks a development build in the toolbar, so it can't be mistaken for the installed app. */
export function DevBadge() {
  const build = getDevBuild()
  if (!build) return null

  const details = [
    build.branch ?? "unknown branch",
    build.instance === "default" ? null : `instance ${build.instance}`,
  ].filter(Boolean)

  return (
    <span
      role="note"
      aria-label="Development build"
      className="flex h-5 shrink-0 items-center gap-1.5 bg-amber-500 px-1.5 text-[11px] leading-none font-medium text-neutral-950"
    >
      <span className="font-semibold tracking-wide">DEV</span>
      <span>{details.join(" · ")}</span>
    </span>
  )
}
