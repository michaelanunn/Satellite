import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Node, mergeAttributes, type Editor, type JSONContent } from "@tiptap/core";
import {
  EditorContent,
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditor,
  type NodeViewProps,
} from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import { Heading2, Highlighter, MessageSquarePlus } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { EmojiField } from "@/components/emoji-field";
import { SidePage } from "@/components/side-page";
import { SheetTitle } from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useAutosave } from "@/hooks/use-autosave";
import { useRedact } from "@/hooks/use-redact";
import { supabase } from "@/integrations/supabase/client";
import { saveNotesDoc } from "@/lib/api/settings";
import { notesDocQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** One full-width notes page, opened from Relationships. Nothing behind it is blurred. */
export function NotesPage({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <SidePage open={open} fullWidth onClose={onClose}>
      {open && <NotesBody />}
    </SidePage>
  );
}

function NotesBody() {
  const doc = useQuery(notesDocQuery());
  if (doc.isPending)
    return (
      <div className="p-12">
        <SheetTitle>Notes</SheetTitle>
        <p className="mt-6 text-sm text-muted-foreground">Loading notes…</p>
      </div>
    );
  if (doc.error)
    return (
      <div className="p-12">
        <SheetTitle>Notes</SheetTitle>
        <p className="mt-6 text-sm text-danger">{doc.error.message}</p>
      </div>
    );
  return <NotesEditor initial={doc.data} />;
}

/** A callout is a block with an editable emoji and normal paragraph content, not raw HTML. */
const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return { emoji: { default: "💡" } };
  },
  parseHTML() {
    return [{ tag: 'div[data-callout="true"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-callout": "true" }), 0];
  },
  addNodeView() {
    return ReactNodeViewRenderer(CalloutView);
  },
});

function CalloutView({ node, updateAttributes, editor }: NodeViewProps) {
  const [open, setOpen] = useState(false);
  const emoji = typeof node.attrs["emoji"] === "string" ? node.attrs["emoji"] : "💡";
  return (
    <NodeViewWrapper className="my-3 flex items-start gap-3 rounded-sm bg-muted px-4 py-3">
      <div contentEditable={false}>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button type="button" aria-label="Callout emoji" className="text-xl">
              {emoji}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-3" align="start">
            <EmojiField
              value={emoji}
              onChange={(next) => {
                updateAttributes({ emoji: next });
                setOpen(false);
                editor.commands.focus();
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
      <NodeViewContent className="min-w-0 flex-1" />
    </NodeViewWrapper>
  );
}

function highlightSelection(editor: Editor, color: "yellow" | "pink") {
  editor
    .chain()
    .focus()
    .toggleHighlight({ color: `var(--hl-${color})` })
    .run();
}

function toggleCallout(editor: Editor) {
  if (editor.isActive("callout")) {
    editor.chain().focus().lift("callout").run();
    return;
  }
  const wrapped = editor.chain().focus().wrapIn("callout", { emoji: "💡" }).run();
  if (wrapped) return;
  editor
    .chain()
    .focus()
    .insertContent({
      type: "callout",
      attrs: { emoji: "💡" },
      content: [{ type: "paragraph" }],
    })
    .run();
}

function toggleHeading(editor: Editor) {
  editor.chain().focus().toggleHeading({ level: 2 }).run();
}

function FormatBar({ editor, className }: { editor: Editor; className?: string }) {
  const keepSelection = (event: { preventDefault: () => void }) => event.preventDefault();
  return (
    <div
      role="toolbar"
      aria-label="Notes formatting"
      className={cn(
        "flex items-center gap-0.5 rounded-md border border-border/70 bg-background/95 px-1 py-0.5 shadow-sm backdrop-blur-sm",
        className,
      )}
    >
      <BarButton
        label="Heading"
        active={editor.isActive("heading", { level: 2 })}
        onMouseDown={keepSelection}
        onClick={() => toggleHeading(editor)}
      >
        <Heading2 className="size-3.5" />
      </BarButton>
      <span className="mx-0.5 h-4 w-px bg-border" />
      <span className="flex h-7 items-center gap-1 px-1.5 text-[11px] text-muted-foreground">
        <Highlighter className="size-3.5" />
        Highlight
      </span>
      <button
        type="button"
        aria-label="Yellow highlight"
        title="Yellow highlight"
        onMouseDown={keepSelection}
        onClick={() => highlightSelection(editor, "yellow")}
        className="size-3.5 rounded-full bg-hl-yellow ring-1 ring-black/5 hover:scale-110"
      />
      <button
        type="button"
        aria-label="Pink highlight"
        title="Pink highlight"
        onMouseDown={keepSelection}
        onClick={() => highlightSelection(editor, "pink")}
        className="mr-1 size-3.5 rounded-full bg-hl-pink ring-1 ring-black/5 hover:scale-110"
      />
      <span className="mx-0.5 h-4 w-px bg-border" />
      <BarButton
        label="Callout"
        active={editor.isActive("callout")}
        onMouseDown={keepSelection}
        onClick={() => toggleCallout(editor)}
      >
        <MessageSquarePlus className="size-3.5" />
      </BarButton>
    </div>
  );
}

function BarButton({
  label,
  active,
  onClick,
  onMouseDown,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  onMouseDown: (event: { preventDefault: () => void }) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onMouseDown={onMouseDown}
      onClick={onClick}
      className={cn(
        "flex h-7 items-center gap-1 rounded px-1.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground",
        active && "bg-accent text-foreground",
      )}
    >
      {children}
      {label}
    </button>
  );
}

function NotesEditor({ initial }: { initial: unknown }) {
  const redact = useRedact();
  const queryClient = useQueryClient();
  // Only a document is handed to the editor; its schema ignores anything it doesn't support.
  const content =
    typeof initial === "object" && initial !== null && "type" in initial
      ? (initial as JSONContent)
      : { type: "doc", content: [{ type: "paragraph" }] };
  const { change, flush, status } = useAutosave(content, async (value) => {
    await saveNotesDoc(supabase, value);
    queryClient.setQueryData(notesDocQuery().queryKey, value);
  });
  const changeRef = useRef(change);
  changeRef.current = change;
  const flushRef = useRef(flush);
  flushRef.current = flush;
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      Highlight.configure({ multicolor: true }),
      Callout,
    ],
    content,
    immediatelyRender: false,
    editorProps: {
      attributes: { role: "textbox", "aria-label": "Notes document", "aria-multiline": "true" },
    },
    onUpdate: ({ editor: current }) => changeRef.current(current.getJSON()),
    onBlur: () => void flushRef.current(),
  });
  // Keep the editor and its save queue alive while its contents are hidden. Turning
  // Private view off must restore this draft, not reopen an older saved document.
  if (redact.on)
    return (
      <div className="p-12">
        <SheetTitle>Notes</SheetTitle>
        <p className="mt-6 text-sm text-muted-foreground">Notes are hidden in Private view.</p>
      </div>
    );
  return (
    <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col px-8 pt-12 pb-10 sm:px-14">
      <div className="mb-8 flex items-center gap-3">
        <SheetTitle className="font-display text-4xl tracking-tight">Notes</SheetTitle>
        {editor && <FormatBar editor={editor} />}
        <span aria-live="polite" className="ml-auto text-xs text-muted-foreground">
          {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : ""}
        </span>
      </div>
      {editor && (
        <BubbleMenu
          editor={editor}
          options={{ placement: "top", offset: 8 }}
          shouldShow={({ editor: current, from, to }) =>
            current.isEditable && from !== to && !current.state.selection.empty
          }
        >
          <FormatBar editor={editor} />
        </BubbleMenu>
      )}
      <ContextMenu>
        <ContextMenuTrigger className="notes-doc flex-1">
          <EditorContent editor={editor} />
        </ContextMenuTrigger>
        <ContextMenuContent className="min-w-44 p-1">
          <ContextMenuItem onSelect={() => editor && toggleHeading(editor)}>
            Heading
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onSelect={() => editor && highlightSelection(editor, "yellow")}>
            <span className="mr-2 size-2.5 rounded-full bg-hl-yellow" /> Yellow highlight
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => editor && highlightSelection(editor, "pink")}>
            <span className="mr-2 size-2.5 rounded-full bg-hl-pink" /> Pink highlight
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => editor?.chain().focus().unsetHighlight().run()}>
            Remove highlight
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onSelect={() => editor && toggleCallout(editor)}>
            Callout
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    </div>
  );
}
