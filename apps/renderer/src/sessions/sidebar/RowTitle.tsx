/**
 * A sidebar row's title, with its tags as quiet hashtags on a line beneath.
 * The rows are a fixed height either way, so tagging a chat doesn't move
 * the rows below it.
 */
export function RowTitle({
  title,
  tags,
}: {
  title: string
  tags: readonly string[]
}) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="truncate text-sm font-medium">{title}</span>
      {tags.length > 0 ? (
        <span
          aria-label="Tags"
          className="truncate text-xs text-muted-foreground"
        >
          {tags.map((tag, index) => (
            <span key={tag}>
              {index > 0 ? " " : null}
              <span className="text-muted-foreground/50">#</span>
              {tag}
            </span>
          ))}
        </span>
      ) : null}
    </span>
  )
}
