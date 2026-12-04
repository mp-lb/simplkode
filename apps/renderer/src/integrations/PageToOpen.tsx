/** A page the user needs, opened in their browser or, if that failed, to open. */
export function PageToOpen({ url, opened }: { url: string; opened: boolean }) {
  return (
    <p className="text-muted-foreground">
      {opened
        ? "Opened in your browser. If it didn't appear, "
        : "Open this page: "}
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="break-all text-foreground underline underline-offset-2"
      >
        {opened ? "open it here" : url}
      </a>
      {opened ? "." : null}
    </p>
  )
}
