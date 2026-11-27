import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

/** Agent output. Styles live under `.markdown` in index.css. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="markdown text-sm leading-relaxed">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  )
}
