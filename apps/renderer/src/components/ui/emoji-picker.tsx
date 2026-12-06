"use client";

import * as React from "react";
import { EmojiPicker as FrimousseEmojiPicker } from "frimousse";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type EmojiPickerPanelProps = {
  onClear?: (() => void) | undefined;
  onSelect: (emoji: string) => void;
};

/** The searchable emoji grid on its own, for embedding outside a popover. */
export const EmojiPickerPanel = ({ onClear, onSelect }: EmojiPickerPanelProps) => (
  <FrimousseEmojiPicker.Root
    className="isolate flex h-[340px] w-[284px] flex-col bg-background text-foreground"
    columns={8}
    onEmojiSelect={(emoji) => onSelect(emoji.emoji)}
  >
    <div className="mx-2 mt-2 flex gap-1.5">
      <FrimousseEmojiPicker.Search
        className="h-9 min-w-0 flex-1 rounded-md border bg-background px-2.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        placeholder="Search emoji..."
      />
      {onClear ? (
        <button
          className="h-9 shrink-0 rounded-md border bg-background px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onClick={onClear}
          type="button"
        >
          Remove
        </button>
      ) : null}
    </div>
    <FrimousseEmojiPicker.Viewport className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-1">
      <FrimousseEmojiPicker.Loading className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Loading emoji...
      </FrimousseEmojiPicker.Loading>
      <FrimousseEmojiPicker.Empty className="flex h-full items-center justify-center text-sm text-muted-foreground">
        No emoji found.
      </FrimousseEmojiPicker.Empty>
      <FrimousseEmojiPicker.List
        className="select-none pb-2"
        components={{
          CategoryHeader: ({ category, className, ...props }) => (
            <div
              {...props}
              className={cn(
                "sticky top-0 bg-background px-1 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground",
                className,
              )}
            >
              {category.label}
            </div>
          ),
          Row: ({ className, ...props }) => (
            <div {...props} className={cn("flex", className)} />
          ),
          Emoji: ({ emoji, className, ...props }) => (
            <button
              {...props}
              className={cn(
                "flex size-[33px] items-center justify-center rounded-md text-xl transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none data-[active]:bg-muted",
                className,
              )}
              type="button"
            >
              {emoji.emoji}
            </button>
          ),
        }}
      />
    </FrimousseEmojiPicker.Viewport>
  </FrimousseEmojiPicker.Root>
);

type EmojiPickerProps = {
  align?: "start" | "center" | "end";
  "aria-label"?: string;
  className?: string;
  /** Lets the user remove the emoji, calling `onChange("")`. */
  clearable?: boolean;
  disabled?: boolean;
  onChange: (emoji: string) => void;
  placeholder?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  value?: string;
};

const triggerSizes = {
  sm: "size-8 text-base",
  md: "size-9 text-lg",
  lg: "size-10 text-xl",
};

/**
 * A square button showing the chosen emoji that opens the picker in a
 * popover, closing on pick. For a custom trigger, put `EmojiPickerPanel` in
 * your own popover.
 */
export const EmojiPicker = ({
  align = "start",
  "aria-label": ariaLabel = "Choose emoji",
  className,
  clearable = false,
  disabled = false,
  onChange,
  placeholder = "📦",
  size = "md",
  value,
}: EmojiPickerProps) => {
  const [open, setOpen] = React.useState(false);

  const choose = (emoji: string) => {
    onChange(emoji);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={ariaLabel}
        className={cn(
          "flex shrink-0 items-center justify-center rounded-md border bg-background transition-colors hover:bg-muted focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
          triggerSizes[size],
          !value && "text-muted-foreground",
          className,
        )}
        disabled={disabled}
        type="button"
      >
        {value || placeholder}
      </PopoverTrigger>
      <PopoverContent align={align} className="w-auto overflow-hidden p-0">
        <EmojiPickerPanel
          onClear={clearable && value ? () => choose("") : undefined}
          onSelect={choose}
        />
      </PopoverContent>
    </Popover>
  );
};
