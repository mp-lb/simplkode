import React, { Suspense, type ComponentProps, memo, use } from "react";
import Markdown, { defaultUrlTransform, type Components, type ExtraProps } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { RenderErrorBoundary } from "./RenderErrorBoundary";
import { cn } from "../lib/utils";
import { MarkdownCodeBlock, SuspenseShikiCodeBlock } from "./chat/MarkdownCodeBlock";
import { MarkdownTable } from "./chat/MarkdownTable";
import { ChatMarkdownImage } from "../media/ChatMarkdownImage";
import {
  extractCodeBlock,
  extractFenceLanguage,
  extractFenceTitle,
  extractPreCodeMeta,
} from "./chat/MarkdownCodeBlock.logic";

// Modified from T3 Code: its core rendering path, on react-markdown with GFM
// rather than T3's Words parser (a WASM build T3 vendors). Kept: headings at
// the message's level, code blocks with highlighting and copy, tables, links
// (web links open in the browser; file links show their path), images (local
// paths load through the server) and the compact one-line preview. Raw HTML
// always shows as the text it was written as. Cut: math,
// insights, GitHub alerts, skills and context chips, citations, artifact
// templates, task list edits, mermaid, file link actions and editors, pull
// request and issue previews, media galleries and previews, streamed block
// caching and copying rich text.

/** What a kind of message adds to chat Markdown. Pass a stable object. */
export interface MarkdownExtensions {
  /** A sent user message: a single `~` stays text, as the composer showed it. */
  readonly userMessage?: boolean;
  /** The whole message flattened to one line of text, or `fallback` when empty. */
  readonly preview?: { readonly fallback: string; readonly maxLength: number };
}

interface ChatMarkdownProps {
  /** Compact markdown transforms remove blocks before rendering inside a label. */
  inline?: boolean;
  text: string;
  cwd: string | undefined;
  isStreaming?: boolean;
  className?: string;
  lineBreaks?: boolean;
  extensions?: MarkdownExtensions | undefined;
  headingLevelOffset?: number | undefined;
}

const NO_EXTENSIONS: MarkdownExtensions = {};

interface ChatMarkdownRendererState {
  readonly cwd: string | undefined;
  readonly isStreaming: boolean;
  readonly headingLevelOffset: number;
}

const ChatMarkdownRendererContext = React.createContext<ChatMarkdownRendererState>(null!);

function markdownHeadingRenderer(level: 1 | 2 | 3 | 4 | 5 | 6) {
  const Tag = `h${level}` as const;
  return function MarkdownHeading({
    node: _node,
    ...props
  }: ComponentProps<typeof Tag> & ExtraProps) {
    const { headingLevelOffset } = use(ChatMarkdownRendererContext);
    return (
      <Tag
        {...props}
        aria-level={headingLevelOffset > 0 ? Math.min(level + headingLevelOffset, 6) : undefined}
      />
    );
  };
}

// react-markdown's defaultUrlTransform, keeping file:// links and images.
function markdownUrlTransform(href: string) {
  return href.startsWith("file://") ? href : defaultUrlTransform(href);
}

const WEB_LINK = /^(?:https?:|mailto:)/i;

function fileLinkPath(href: string, cwd: string | undefined): string {
  const path = href.startsWith("file://") ? decodeURI(href.slice("file://".length)) : href;
  if (path.startsWith("/") || path.startsWith("~") || !cwd) return path;
  return `${cwd.replace(/\/+$/, "")}/${path.replace(/^\.\//, "")}`;
}

const CHAT_MARKDOWN_COMPONENTS = {
  h1: markdownHeadingRenderer(1),
  h2: markdownHeadingRenderer(2),
  h3: markdownHeadingRenderer(3),
  h4: markdownHeadingRenderer(4),
  h5: markdownHeadingRenderer(5),
  h6: markdownHeadingRenderer(6),
  a: function MarkdownAnchor({ node: _node, href, children, ...props }) {
    const { cwd } = use(ChatMarkdownRendererContext);
    if (!href || href.startsWith("#") || WEB_LINK.test(href)) {
      return (
        <a {...props} href={href} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      );
    }
    return (
      <span className="chat-markdown-file-link" title={fileLinkPath(href, cwd)}>
        {children}
      </span>
    );
  },
  img: function MarkdownImage({ node: _node, src, alt, title }) {
    return typeof src === "string" ? (
      <ChatMarkdownImage src={src} alt={alt ?? ""} title={title} />
    ) : null;
  },
  table: function MarkdownTableRenderer({ node: _node, ...props }) {
    return <MarkdownTable {...props} />;
  },
  pre: function MarkdownPre({ node, children, ...props }) {
    const { isStreaming } = use(ChatMarkdownRendererContext);
    const codeBlock = extractCodeBlock(children);
    if (!codeBlock) {
      return <pre {...props}>{children}</pre>;
    }

    const language = extractFenceLanguage(codeBlock.className);
    const fenceTitle = extractFenceTitle(extractPreCodeMeta(node));
    return (
      <MarkdownCodeBlock code={codeBlock.code} language={language} fenceTitle={fenceTitle}>
        <RenderErrorBoundary
          resetKeys={[codeBlock.code, language, isStreaming]}
          fallback={<pre {...props}>{children}</pre>}
        >
          <Suspense
            fallback={
              <pre {...props} className="invisible" aria-hidden>
                {children}
              </pre>
            }
          >
            <SuspenseShikiCodeBlock
              className={codeBlock.className}
              code={codeBlock.code}
              isStreaming={isStreaming}
            />
          </Suspense>
        </RenderErrorBoundary>
      </MarkdownCodeBlock>
    );
  },
} satisfies Components;

/** Markdown syntax stripped, so a preview reads as plain text on one line. */
function previewText(text: string, preview: NonNullable<MarkdownExtensions["preview"]>) {
  const flattened = text
    .replace(/```[^\n]*\n?/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^[ \t]*(?:#{1,6}|>|[-*+]|\d+[.)])[ \t]+/gm, "")
    .replace(/`+|\*\*|__|~~/g, "")
    .replace(/(^|[^\w*])[*_]([^*_\n]+)[*_](?![\w*])/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
  return flattened.slice(0, preview.maxLength) || preview.fallback;
}

function ChatMarkdown({
  text,
  className,
  inline = false,
  lineBreaks = false,
  extensions = NO_EXTENSIONS,
  ...props
}: ChatMarkdownProps) {
  const Root = inline ? "span" : "div";
  const isStreaming = props.isStreaming === true;
  const rootClassName = cn(
    "chat-markdown w-full min-w-0 [overflow-wrap:anywhere] [word-break:break-word]",
    !inline && "text-sm leading-relaxed text-foreground/90",
    className,
  );

  if (extensions.preview) {
    return <Root className={rootClassName}>{previewText(text, extensions.preview)}</Root>;
  }

  return (
    <Root className={rootClassName} data-streaming={isStreaming ? "" : undefined}>
      <ChatMarkdownRendererContext
        value={{
          cwd: props.cwd,
          isStreaming,
          headingLevelOffset: props.headingLevelOffset ?? 0,
        }}
      >
        <Markdown
          remarkPlugins={[
            [remarkGfm, { singleTilde: extensions.userMessage !== true }],
            ...(lineBreaks ? [remarkBreaks] : []),
          ]}
          urlTransform={markdownUrlTransform}
          components={CHAT_MARKDOWN_COMPONENTS}
        >
          {text}
        </Markdown>
      </ChatMarkdownRendererContext>
    </Root>
  );
}

export default memo(ChatMarkdown);
