import { EmojiPicker } from "frimousse";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface Props {
  value: string;
  onChange: (emoji: string) => void;
  /** A few one-tap choices shown beside the full picker. */
  quick: readonly string[];
}

/** Pick any emoji: a few quick choices, plus the whole searchable set. */
export function EmojiField({ value, onChange, quick }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-1">
        <span
          aria-label={`Chosen icon ${value}`}
          className="mr-1 flex size-11 items-center justify-center rounded-sm border border-ring bg-accent text-2xl"
        >
          {value}
        </span>
        {quick.map((i) => (
          <button
            key={i}
            type="button"
            aria-label={`Icon ${i}`}
            aria-pressed={value === i}
            onClick={() => onChange(i)}
            className={cn("size-8 rounded-sm text-lg hover:bg-accent", value === i && "bg-accent")}
          >
            {i}
          </button>
        ))}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="ml-1 rounded-sm border border-input px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          {open ? "Hide emoji" : "All emoji"}
        </button>
      </div>
      {open && (
        <EmojiPicker.Root
          columns={9}
          onEmojiSelect={({ emoji }) => {
            onChange(emoji);
            setOpen(false);
          }}
          className="flex h-64 w-full flex-col rounded-sm border border-border bg-card"
        >
          <EmojiPicker.Search
            aria-label="Search emoji"
            placeholder="Search emoji"
            className="m-2 h-8 rounded-sm border border-input bg-background px-2 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          />
          <EmojiPicker.Viewport className="relative flex-1 outline-hidden">
            <EmojiPicker.Loading className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
              Loading…
            </EmojiPicker.Loading>
            <EmojiPicker.Empty className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
              No emoji found.
            </EmojiPicker.Empty>
            <EmojiPicker.List
              className="pb-2 select-none"
              components={{
                CategoryHeader: ({ category, ...props }) => (
                  <div
                    className="bg-card px-3 pt-2 pb-1 font-mono text-[11px] uppercase tracking-wide text-muted-foreground"
                    {...props}
                  >
                    {category.label}
                  </div>
                ),
                Row: ({ children, ...props }) => (
                  <div className="scroll-my-1 px-2" {...props}>
                    {children}
                  </div>
                ),
                Emoji: ({ emoji, ...props }) => (
                  <button
                    type="button"
                    className="flex size-8 items-center justify-center rounded-sm text-lg data-[active]:bg-accent"
                    {...props}
                  >
                    {emoji.emoji}
                  </button>
                ),
              }}
            />
          </EmojiPicker.Viewport>
        </EmojiPicker.Root>
      )}
    </div>
  );
}
