import { type ComponentProps } from "react";

// Modified from T3 Code: the table scrolls sideways in a plain container. Its
// copy menu (Markdown, CSV, HTML and PNG) is cut.

export function MarkdownTable({ children, ...props }: ComponentProps<"table">) {
  return (
    <div className="chat-markdown-table-container">
      <div className="w-full max-w-full overflow-x-auto">
        <table {...props}>{children}</table>
      </div>
    </div>
  );
}
