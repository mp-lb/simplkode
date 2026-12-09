/**
 * The card behind a draft, shown while it's being prepared: a slightly
 * darker background with a soft grey sheen, faintly iridescent, passing over it. It sits
 * just outside its (relatively positioned, isolated) parent, or on its
 * edge with `hug`, for a parent with its own border. See preparingCard.css.
 */
export function PreparingCard({
  active,
  hug = false,
}: {
  active: boolean
  hug?: boolean
}) {
  return (
    <span
      aria-hidden
      className="preparing-card"
      data-active={active || undefined}
      data-hug={hug || undefined}
    />
  )
}
