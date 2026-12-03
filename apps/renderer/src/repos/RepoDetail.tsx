import type { LucideIcon } from "lucide-react"
import { CopyMenu } from "./CopyMenu"

const rowClass =
  "flex min-w-0 items-center gap-1.5 text-muted-foreground outline-none hover:text-foreground hover:underline focus-visible:text-foreground focus-visible:underline [&_svg]:size-3.5 [&_svg]:shrink-0"

/**
 * One fact about a repo on its card, such as where it lives: an icon and
 * text that open it, as a link when given `href` or else with `onOpen`.
 * Right-clicking offers to copy `copyText`. It sits above the card's
 * click-anywhere area, so it gets its own clicks.
 */
export function RepoDetail({
  icon: Icon,
  text,
  title,
  copyText,
  copyLabel,
  href,
  onOpen,
}: {
  icon: LucideIcon
  text: string
  title: string
  copyText: string
  copyLabel: string
  href?: string
  onOpen?: () => void
}) {
  const content = (
    <>
      <Icon aria-hidden />
      <span className="truncate">{text}</span>
    </>
  )

  return (
    <li className="relative z-10 flex min-w-0">
      <CopyMenu text={copyText} label={copyLabel}>
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            title={title}
            className={rowClass}
          >
            {content}
          </a>
        ) : (
          <button
            type="button"
            title={title}
            className={rowClass}
            onClick={onOpen}
          >
            {content}
          </button>
        )}
      </CopyMenu>
    </li>
  )
}
