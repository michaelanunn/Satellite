import { useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizeTag } from "@/lib/core/types";
import { useRedact } from "@/hooks/use-redact";

interface Props {
  id: string;
  value: string[];
  onChange: (tags: string[]) => void;
  suggestions?: readonly string[];
  placeholder?: string;
  tone?: "plain" | "friction";
}

export function TagInput({
  id,
  value,
  onChange,
  suggestions = [],
  placeholder,
  tone = "plain",
}: Props) {
  const [draft, setDraft] = useState("");
  const redact = useRedact();

  const add = (raw: string) => {
    const tag = normalizeTag(raw);
    if (tag && !value.includes(tag)) onChange([...value, tag]);
    setDraft("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === "Enter" && !e.metaKey && !e.ctrlKey) || e.key === ",") {
      if (draft.trim()) {
        e.preventDefault();
        add(draft);
      } else if (e.key === ",") {
        e.preventDefault();
      }
    } else if (e.key === "Backspace" && !draft && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const open = suggestions.filter((s) => !value.includes(s));

  return (
    <div>
      <div className="flex min-h-9 flex-wrap items-center gap-1 rounded-md border border-input bg-card px-2 py-1 focus-within:ring-2 focus-within:ring-ring">
        {value.map((tag) => (
          <span
            key={tag}
            className={cn(
              "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs",
              tone === "friction"
                ? "bg-danger-soft text-danger"
                : "bg-secondary text-secondary-foreground",
            )}
          >
            {redact.text(tag)}
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Remove ${tag}`}
              onClick={() => onChange(value.filter((t) => t !== tag))}
              className="opacity-60 hover:opacity-100"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => draft.trim() && add(draft)}
          placeholder={value.length === 0 ? placeholder : undefined}
          className="min-w-24 flex-1 bg-transparent py-0.5 text-sm outline-hidden placeholder:text-muted-foreground"
        />
      </div>
      {open.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {open.map((s) => (
            <button
              key={s}
              type="button"
              tabIndex={-1}
              onClick={() => add(s)}
              className="rounded-sm border border-dashed border-input px-1.5 py-0.5 text-xs text-muted-foreground hover:border-solid hover:bg-accent hover:text-foreground"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
