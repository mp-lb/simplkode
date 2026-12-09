/**
 * A rainbow glow round its (relatively positioned) parent while the draft
 * is being prepared: faint while the organizer works on its own ("auto"),
 * bright while the user waits on it ("waiting"). It sits just outside its
 * parent, or on its edge with `hug`, for a parent with its own border.
 * See preparingGlow.css.
 */
export function PreparingGlow({
  state,
  hug = false,
}: {
  state: "idle" | "auto" | "waiting"
  hug?: boolean
}) {
  return (
    <span
      aria-hidden
      className="preparing-glow"
      data-state={state}
      data-hug={hug || undefined}
    >
      <span className="preparing-glow-haze">
        <span className="preparing-glow-ring" />
      </span>
      <span className="preparing-glow-ring" />
    </span>
  )
}
