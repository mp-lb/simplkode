import { getDevBuild } from "./getDevBuild"

/** A strip that marks a development build so it can't be mistaken for the installed app. */
export function DevBanner() {
  const build = getDevBuild()
  if (!build) return null

  const details = [
    build.branch ?? "unknown branch",
    build.instance === "default" ? null : `instance ${build.instance}`,
  ].filter(Boolean)

  return (
    <div
      role="note"
      aria-label="Development build"
      className="flex h-5 shrink-0 items-center gap-2 bg-amber-500 px-3 text-[11px] leading-none font-medium text-neutral-950"
    >
      <span className="font-semibold tracking-wide">DEV</span>
      <span>{details.join(" · ")}</span>
    </div>
  )
}
