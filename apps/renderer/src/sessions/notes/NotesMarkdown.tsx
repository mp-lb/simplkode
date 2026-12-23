import { linkKind } from "@mp-lb/simplkode-core"
import Markdown, { type Components } from "react-markdown"
import remarkBreaks from "remark-breaks"
import remarkGfm from "remark-gfm"
import { NoteParagraph } from "./NoteParagraph"

// Notes are short, so only lists and inline formatting render; anything else (headings,
// quotes) shows as its text.
const ALLOWED = [
  "p",
  "ul",
  "ol",
  "li",
  "br",
  "a",
  "strong",
  "em",
  "del",
  "code",
]

const COMPONENTS: Components = {
  ul: ({ children }) => <ul className="list-disc pl-4">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-4">{children}</ol>,
  p: NoteParagraph,
  a: ({ href, children }) =>
    href ? (
      // Opens with the system's handler: the desktop app sends new windows there.
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2 hover:text-primary"
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
  code: ({ children }) => (
    <code className="rounded bg-muted px-1 font-mono text-[0.95em]">
      {children}
    </code>
  ),
}

/** Keeps links the system may open (see `linkKind`) and drops the rest. */
const keepOpenableLinks = (url: string) => (linkKind(url) ? url : "")

/** A chat's notes as compact Markdown: links, bold, italics, code. */
export function NotesMarkdown({ notes }: { notes: string }) {
  return (
    <div className="flex flex-col gap-[var(--notes-gap,0.25rem)]">
      <Markdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        allowedElements={ALLOWED}
        unwrapDisallowed
        urlTransform={keepOpenableLinks}
        components={COMPONENTS}
      >
        {notes}
      </Markdown>
    </div>
  )
}
