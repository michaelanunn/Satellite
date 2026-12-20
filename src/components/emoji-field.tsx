import { EmojiPicker, type EmojiPickerListComponents } from "frimousse";
import { useLayoutEffect, useRef, useState } from "react";

interface Props {
  value: string;
  onChange: (emoji: string) => void;
}

/** One emoji takes this much width; the picker fits as many per row as its width allows. */
const CELL = 38;

const COMPONENTS: Partial<EmojiPickerListComponents> = {
  CategoryHeader: ({ category, ...props }) => (
    <div
      className="bg-card px-2 pt-2 pb-1 font-mono text-[11px] uppercase tracking-wide text-muted-foreground"
      {...props}
    >
      {category.label}
    </div>
  ),
  // A grid, so every row spans the full width with no empty strip at the side.
  Row: ({ children, style, ...props }) => (
    <div
      {...props}
      style={{
        ...style,
        display: "grid",
        gridTemplateColumns: "repeat(var(--frimousse-list-columns), minmax(0, 1fr))",
      }}
    >
      {children}
    </div>
  ),
  Emoji: ({ emoji, ...props }) => (
    <button
      type="button"
      className="flex h-9 items-center justify-center rounded-sm text-xl data-[active]:bg-accent"
      {...props}
    >
      {emoji.emoji}
    </button>
  ),
};

/** The chosen emoji; clicking it opens the whole searchable set. */
export function EmojiField({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [columns, setColumns] = useState(9);
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setColumns(Math.max(5, Math.floor(el.clientWidth / CELL)));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="grid gap-2">
      <button
        type="button"
        aria-label={`Icon ${value} — change`}
        aria-expanded={open}
        title="Change icon"
        onClick={() => setOpen((o) => !o)}
        className="flex size-14 items-center justify-center rounded-sm text-5xl leading-none hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        {value}
      </button>
      {open && (
        <EmojiPicker.Root
          columns={columns}
          onEmojiSelect={({ emoji }) => {
            onChange(emoji);
            setOpen(false);
          }}
          className="flex h-72 w-full flex-col overflow-hidden rounded-sm border border-border bg-card"
        >
          <EmojiPicker.Search
            aria-label="Search emoji"
            placeholder="Search emoji"
            className="m-2 h-8 rounded-sm border border-input bg-background px-2 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          />
          <EmojiPicker.Viewport
            className="relative flex-1 outline-hidden"
            style={{ scrollbarGutter: "auto" }}
          >
            <EmojiPicker.Loading className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
              Loading…
            </EmojiPicker.Loading>
            <EmojiPicker.Empty className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
              No emoji found.
            </EmojiPicker.Empty>
            <EmojiPicker.List className="select-none" components={COMPONENTS} />
          </EmojiPicker.Viewport>
        </EmojiPicker.Root>
      )}
    </div>
  );
}
