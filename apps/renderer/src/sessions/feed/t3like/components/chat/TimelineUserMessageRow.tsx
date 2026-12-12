import type { MarkdownExtensions } from "../ChatMarkdown";
import { T, useGT, useMessages } from "gt-react";
import { resolveUserMessagePresentation } from "~/client-runtime/userMessage";
import { memo, use, useState } from "react";
import { type ChatFileAttachment, type ChatImageAttachment } from "../../types";
import ChatMarkdown from "../ChatMarkdown";
import {
  ChevronDownIcon,
  FileTextIcon,
  type LucideIcon,
  MessagesSquareIcon,
  PencilIcon,
  Redo2Icon,
} from "lucide-react";
import { Button, InlineButton } from "../ui/button";
import { FreshSessionRow } from "./V2LifecycleRow";
import { MessageCopyButton } from "./MessageCopyButton";
import { cn } from "~/lib/utils";
import { formatBytes } from "../../lib/formatBytes";
import { formatChatTimestampTooltip, formatDayAwareTimestamp } from "../../timestampFormat";
import { useTallEnoughToFold } from "./useTallEnoughToFold";
import { TimelineRowActivityCtx, TimelineRowCtx, type TimelineRow } from "./timelineRowContext";
import type { MessageId } from "@mp-lb/simplkode-contracts";
import { MESSAGE_HEADING_LEVEL, MessageAuthorHeading } from "./TimelineRowParts";
import { userMessageFileLabel } from "./TimelineUserMessageRow.logic";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

// Modified from T3 Code: a prompt's text, images and file names, the steer
// marker, folded messages from other agents, and copying. Images show their
// attachment URL and files their name and size (T3 previews and downloads
// both, and plays video and audio). Cut with their features: automations and
// workflow openings, model switch rows, guest messages, context chips and
// copying them, snapshots, prompt links, find and image previews. "Edit from
// here" shows only where the session view passes a rewind. Actions float beside a grouped bubble whenever there's
// room (T3 keeps them below on touch screens). The images' row is relative, so
// its screen-reader heading stays inside the feed rather than stretching the page.

// Drawn inside the media so dark screenshots keep an edge on the dark background.
const MEDIA_EDGE_CLASS_NAME =
  "relative after:pointer-events-none after:absolute after:inset-0 after:z-10 after:ring-1 after:ring-inset after:ring-black/9 dark:after:ring-white/12";

const BUBBLE_CHIP_CLASS_NAME =
  "[&_[data-slot=context-chip]]:[--context-chip-message-ink:var(--context-chip-message)]";

export function UserMessageRow({ row }: { row: Extract<TimelineRow, { kind: "message" }> }) {
  const item = row.projectedItem?.item;
  return (
    <>
      {item?.type === "user_message" && item.freshContext ? <FreshSessionRow /> : null}
      <UserTimelineRow row={row} />
    </>
  );
}

function FoldedMessageHeader(props: {
  icon: LucideIcon;
  label: string;
  /** A generic label (not a thread title) never truncates, whatever its length in the UI language. */
  fitLabel?: boolean;
  summary: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const Icon = props.icon;
  return (
    <button
      type="button"
      aria-expanded={props.expanded}
      data-scroll-anchor-ignore
      onClick={props.onToggle}
      className="flex w-full min-w-0 items-center gap-1.5 px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Icon className="size-4 shrink-0 stroke-2 text-muted-foreground" />
      <span
        className={cn(
          "shrink-0 text-muted-foreground",
          props.fitLabel !== true && "max-w-1/2 truncate",
        )}
      >
        {props.label}
      </span>
      {/* Mentioned macOS paths can be NFD; compose them like the chips in the body. */}
      <span className="min-w-0 flex-1 truncate">{props.summary.normalize("NFC")}</span>
      <ChevronDownIcon
        className={cn(
          "size-3.5 shrink-0 text-muted-foreground transition-transform",
          props.expanded && "rotate-180",
        )}
      />
    </button>
  );
}

function UserMessageProjectedStatus({ row }: { row: Extract<TimelineRow, { kind: "message" }> }) {
  const status = row.projectedItem?.item.status;
  if (
    status === undefined ||
    status === "completed" ||
    status === "pending" ||
    status === "waiting"
  )
    return null;
  return (
    <div className="me-1 flex items-center gap-1.5">
      <span className="rounded-none border border-destructive/25 bg-destructive/8 px-1.5 py-0.5 text-3xs font-medium text-destructive">
        {status}
      </span>
    </div>
  );
}

function UserTimelineRow({ row }: { row: Extract<TimelineRow, { kind: "message" }> }) {
  const ctx = use(TimelineRowCtx);
  const gt = useGT();
  const m = useMessages();
  const senderThreadId = row.message.senderThreadId;
  const attachments = row.message.attachments ?? [];
  const regularImages = attachments.filter(
    (attachment): attachment is ChatImageAttachment => attachment.type === "image",
  );
  const otherUserFiles = attachments.filter(
    (attachment): attachment is ChatFileAttachment => attachment.type === "file",
  );
  const unknownAttachments = attachments.filter(
    (attachment) => attachment.type !== "image" && attachment.type !== "file",
  );
  const userMessage = resolveUserMessagePresentation(row.message);
  // Messages from other agents fold to one line so the user's own messages stay easy to find.
  const folded = userMessage.attribution === "agent";
  const [expanded, setExpanded] = useState(false);
  const senderLabel = gt("Agent", { $context: "sender of a message from another agent" });
  const text = userMessage.text;
  // Images sent without words show as media, not as a bubble around them.
  const mediaOnly =
    !folded &&
    text.trim() === "" &&
    otherUserFiles.length === 0 &&
    unknownAttachments.length === 0 &&
    regularImages.length > 0;
  // Media sent with words sits above the bubble as its own shape, like a chat app.
  const mediaAboveText = !folded && !mediaOnly && regularImages.length > 0;
  const standaloneMedia = mediaOnly || mediaAboveText;
  // A lone image keeps its own shape; a 4:3 crop hides most of a wide screenshot.
  const loneImage = standaloneMedia && regularImages.length === 1;
  // Several images share one shape, split by hairlines.
  const collage = standaloneMedia && regularImages.length > 1;
  const foldSummary =
    text
      .split(/\r?\n/)
      .find((line) => line.trim().length > 0)
      ?.trim() ?? "";

  const mediaBlock =
    regularImages.length > 0 ? (
      <div
        className={cn(
          "grid",
          loneImage
            ? "max-w-full"
            : collage
              ? cn(
                  MEDIA_EDGE_CLASS_NAME,
                  "w-80 max-w-full gap-px overflow-hidden bg-black/9 dark:bg-white/12",
                  regularImages.length === 2
                    ? "auto-rows-[12rem] grid-cols-2"
                    : regularImages.length === 3
                      ? "auto-rows-[calc(6rem-0.5px)] grid-cols-[3fr_2fr]"
                      : "auto-rows-[6rem] grid-cols-2",
                )
              : "w-80 max-w-full",
        )}
      >
        {regularImages.map((image, index) => (
          <div
            key={image.id}
            className={cn(
              "bg-background/70",
              loneImage
                ? cn(MEDIA_EDGE_CLASS_NAME, "overflow-hidden")
                : collage
                  ? cn(
                      "overflow-hidden bg-background",
                      regularImages.length === 3 && index === 0 && "row-span-2",
                      regularImages.length > 3 &&
                        regularImages.length % 2 === 1 &&
                        index === regularImages.length - 1 &&
                        "col-span-2",
                    )
                  : cn(MEDIA_EDGE_CLASS_NAME, "aspect-[4/3] overflow-hidden"),
            )}
          >
            {image.previewUrl ? (
              <a
                href={image.previewUrl}
                target="_blank"
                rel="noreferrer"
                className="block h-full w-full cursor-zoom-in"
                aria-label={gt("Preview {label}", { label: image.name })}
              >
                <img
                  src={image.previewUrl}
                  alt={image.name}
                  decoding="async"
                  loading="lazy"
                  className={cn(
                    "block transform-gpu",
                    loneImage
                      ? "h-48 w-auto min-w-24 max-w-full object-contain"
                      : "size-full object-cover",
                  )}
                />
              </a>
            ) : (
              <div
                className={cn(
                  "flex min-h-[72px] items-center justify-center px-2 py-3 text-center text-2xs text-muted-foreground/70",
                  loneImage && "h-48 w-64 max-w-full",
                  collage && "h-full",
                )}
              >
                {image.name}
              </div>
            )}
          </div>
        ))}
      </div>
    ) : null;

  const floatActions = row.groupedWithNext === true;
  const messageActions = (
    <div
      className={cn(
        "flex items-center justify-end gap-x-2 gap-y-0.5",
        floatActions ? "flex-wrap" : "shrink-0",
      )}
    >
      {folded && senderThreadId !== undefined ? (
        <InlineButton onClick={() => ctx.onOpenThread(senderThreadId)} tone="muted">
          <T>Open thread</T>
        </InlineButton>
      ) : null}
      <SharedTooltipTrigger
        render={<p className="text-muted-foreground text-xs tabular-nums" />}
        label={formatChatTimestampTooltip(row.message.createdAt, ctx.timestampFormat, m)}
      >
        {formatDayAwareTimestamp(
          row.message.createdAt,
          ctx.timestampFormat,
          undefined,
          undefined,
          m,
        )}
      </SharedTooltipTrigger>
      <div className={cn("flex items-center gap-0.5", floatActions && "flex-wrap justify-end")}>
        {typeof row.revertTurnCount === "number" && ctx.onRevertToTurnCount ? (
          <RevertUserMessageButton turnCount={row.revertTurnCount} messageId={row.message.id} />
        ) : null}
        {text && <MessageCopyButton text={text} variant="ghost" />}
      </div>
    </div>
  );
  return (
    <div
      className="group @container flex flex-col items-end gap-1"
      data-user-message-attribution={folded ? "agent" : undefined}
    >
      {userMessage.attribution === "t3code" ? (
        <p
          className="me-1 text-2xs text-muted-foreground/70"
          data-user-message-attribution="t3code"
        >
          <T>Sent by simplkode</T>
        </p>
      ) : null}
      {(row.message.inputIntent === "steer" ||
        row.message.inputIntent === "promoted_queued_to_steer") &&
      !row.continuesSteer ? (
        <UserMessageIntentMarker
          intent={row.message.inputIntent}
          unread={row.projectedItem?.item.status === "pending"}
        />
      ) : null}
      {mediaAboveText ? (
        <div className="relative flex max-w-[80%] justify-end">
          {/* The heading leads the media so screen readers reach it before the images. */}
          <MessageAuthorHeading>
            {gt("You", { $context: "author of the user's own message" })}
          </MessageAuthorHeading>
          {mediaBlock}
        </div>
      ) : null}
      <div
        className={cn(
          "relative min-w-0 max-w-[80%] text-message-foreground",
          BUBBLE_CHIP_CLASS_NAME,
          !mediaOnly && "bg-message",
          !folded && !mediaOnly && "p-3",
          folded && expanded && "w-full",
        )}
        data-user-message-bubble=""
      >
        {/* Outside the fold so a collapsed message still has a heading to navigate to. */}
        {mediaAboveText ? null : (
          <MessageAuthorHeading>
            {folded ? senderLabel : gt("You", { $context: "author of the user's own message" })}
          </MessageAuthorHeading>
        )}
        {folded ? (
          <FoldedMessageHeader
            icon={MessagesSquareIcon}
            label={senderLabel}
            fitLabel
            summary={foldSummary}
            expanded={expanded}
            onToggle={() => setExpanded((value) => !value)}
          />
        ) : null}
        {!folded || expanded ? (
          <div className={cn(folded && "max-h-96 overflow-auto px-3 pb-3")}>
            {!mediaAboveText && mediaBlock}
            {otherUserFiles.length > 0 || unknownAttachments.length > 0 ? (
              <div className="mb-2 flex flex-col gap-1">
                {otherUserFiles.map((file) => {
                  const label = userMessageFileLabel(file, m);
                  return (
                    <div key={file.id} className="flex min-w-0 items-center gap-2 py-1 text-sm">
                      <FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{label}</span>
                        <span className="block text-xs text-muted-foreground tabular-nums">
                          {formatBytes(file.sizeBytes)}
                        </span>
                      </span>
                    </div>
                  );
                })}
                {unknownAttachments.map((attachment) => (
                  <div key={attachment.id} className="flex min-w-0 items-center gap-2 py-1 text-sm">
                    <FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{attachment.name}</span>
                  </div>
                ))}
              </div>
            ) : null}
            <CollapsibleUserMessageBody
              text={text}
              markdownCwd={ctx.markdownCwd}
              collapsible={!folded}
            />
          </div>
        ) : null}
        {floatActions ? (
          <div
            className={cn(
              "absolute end-full top-1/2 me-2 hidden w-max max-w-[calc(20cqw-0.5rem)] -translate-y-1/2 @min-[37rem]:flex",
              ACTIONS_REVEAL_CLASS_NAME,
            )}
          >
            {messageActions}
          </div>
        ) : null}
      </div>
      <UserMessageProjectedStatus row={row} />
      {!folded || expanded ? (
        <div
          className={cn(
            "flex w-full max-w-[80%] justify-end pe-1",
            floatActions && "@min-[37rem]:hidden",
            ACTIONS_REVEAL_CLASS_NAME,
          )}
        >
          {messageActions}
        </div>
      ) : null}
    </div>
  );
}

const ACTIONS_REVEAL_CLASS_NAME =
  "items-center text-xs tabular-nums opacity-0 transition-opacity duration-200 pointer-coarse:opacity-100 focus-within:opacity-100 group-hover:opacity-100";

function UserMessageIntentMarker({
  intent,
  unread,
}: {
  readonly intent: "steer" | "promoted_queued_to_steer";
  readonly unread: boolean;
}) {
  const gt = useGT();
  return (
    <SharedTooltipTrigger
      render={
        <div
          className="me-1 flex items-center justify-end gap-1 text-xs leading-none text-muted-foreground"
          data-user-message-intent={intent}
        />
      }
      label={
        unread
          ? gt(
              "Waiting for the agent to read this. It reads steers between steps, after a running command finishes.",
            )
          : intent === "promoted_queued_to_steer"
            ? gt("Originally queued, then promoted to steer the active turn")
            : gt("Steered the active turn")
      }
    >
      <Redo2Icon aria-hidden="true" className="size-3" />
      {unread
        ? gt("Steer · waiting to be read")
        : gt("Steer", { $context: "noun, a message that steers the running turn" })}
    </SharedTooltipTrigger>
  );
}

function RevertUserMessageButton({
  turnCount,
  messageId,
}: {
  turnCount: number;
  messageId: MessageId;
}) {
  const ctx = use(TimelineRowCtx);
  const activity = use(TimelineRowActivityCtx);
  const gt = useGT();

  return (
    <SharedTooltipTrigger
      render={
        <Button
          type="button"
          size="xs"
          variant="ghost"
          disabled={activity.isRevertingCheckpoint || activity.isWorking}
          onClick={() => ctx.onRevertToTurnCount?.(turnCount, messageId)}
          aria-label={gt("Edit from here")}
        />
      }
      label={
        <>
          <T>Edit from here</T>
        </>
      }
    >
      <PencilIcon className="size-3" />
    </SharedTooltipTrigger>
  );
}

const COLLAPSED_USER_MESSAGE_FADE_HEIGHT_REM = 1.75;

const COLLAPSED_USER_MESSAGE_FADE_MASK = `linear-gradient(to bottom, black calc(100% - ${COLLAPSED_USER_MESSAGE_FADE_HEIGHT_REM}rem), transparent)`;

const CollapsibleUserMessageBody = memo(function CollapsibleUserMessageBody(props: {
  text: string;
  markdownCwd: string | undefined;
  collapsible?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasVisibleBody = props.text.trim().length > 0;
  const { ref: contentRef, tallEnough: canCollapse } = useTallEnoughToFold(
    props.collapsible !== false && hasVisibleBody,
  );
  const isCollapsed = canCollapse && !expanded;
  const showCollapseControl = canCollapse;

  return (
    <div>
      {hasVisibleBody ? (
        <div
          className={cn("relative", isCollapsed && "max-h-44 overflow-hidden")}
          data-user-message-body="true"
          data-thread-find-text="true"
          data-user-message-collapsed={isCollapsed ? "true" : "false"}
          data-user-message-collapsible={canCollapse ? "true" : "false"}
          data-user-message-fade={isCollapsed ? "true" : "false"}
          style={
            isCollapsed
              ? {
                  WebkitMaskImage: COLLAPSED_USER_MESSAGE_FADE_MASK,
                  maskImage: COLLAPSED_USER_MESSAGE_FADE_MASK,
                }
              : undefined
          }
        >
          <div ref={contentRef}>
            <UserMessageBody text={props.text} markdownCwd={props.markdownCwd} />
          </div>
        </div>
      ) : null}
      {showCollapseControl ? (
        <div className="mt-1.5 flex items-center justify-end gap-2" data-user-message-footer="true">
          {showCollapseControl ? (
            <Button
              type="button"
              size="xs"
              variant="ghost-muted"
              aria-expanded={expanded}
              data-scroll-anchor-ignore
              onClick={() => setExpanded((value) => !value)}
              className="-ml-1"
            >
              {expanded ? <T>Show less</T> : <T>Show full message</T>}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});

const USER_MESSAGE_MARKDOWN: MarkdownExtensions = { userMessage: true };

const UserMessageBody = memo(function UserMessageBody(props: {
  text: string;
  markdownCwd: string | undefined;
}) {
  if (props.text.length === 0) {
    return null;
  }
  return (
    <ChatMarkdown
      text={props.text}
      cwd={props.markdownCwd}
      className="text-message-foreground user-message-markdown"
      lineBreaks
      extensions={USER_MESSAGE_MARKDOWN}
      headingLevelOffset={MESSAGE_HEADING_LEVEL}
    />
  );
});
