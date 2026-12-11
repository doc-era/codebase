"use client";

import {
  useState,
  useRef,
  useEffect,
  forwardRef,
  useImperativeHandle,
} from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bold, Italic, List, Link as LinkIcon } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useTranslations } from "next-intl";
import { renderCommentPreview } from "@/lib/safe-text";

interface Member {
  id: string;
  name: string;
  email: string;
}

interface CommentEditorProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  placeholder?: string;
  submitLabel?: string;
  isSubmitting?: boolean;
  members?: Member[];
  showCancel?: boolean;
}

export interface CommentEditorHandle {
  focus: () => void;
}

export const CommentEditor = forwardRef<
  CommentEditorHandle,
  CommentEditorProps
>(function CommentEditor(
  {
    value,
    onChange,
    onSubmit,
    onCancel,
    placeholder,
    submitLabel,
    isSubmitting = false,
    members = [],
    showCancel = false,
  },
  ref
) {
  const t = useTranslations();
  const [showMentions, setShowMentions] = useState(false);
  const [mentionSearch, setMentionSearch] = useState("");
  const [selectedMentionIndex, setSelectedMentionIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Expose focus method to parent
  useImperativeHandle(ref, () => ({
    focus: () => {
      textareaRef.current?.focus();
    },
  }));

  // Filter members based on search
  const filteredMembers = members.filter((member) =>
    member.name.toLowerCase().includes(mentionSearch.toLowerCase())
  );

  // Handle @ key press to show mentions
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    onChange(newValue);

    // Detect @ symbol for mentions
    const cursorPosition = e.target.selectionStart;
    const textBeforeCursor = newValue.slice(0, cursorPosition);
    const lastAtIndex = textBeforeCursor.lastIndexOf("@");

    if (lastAtIndex !== -1) {
      const textAfterAt = textBeforeCursor.slice(lastAtIndex + 1);

      // Check if there's no space after @
      if (!textAfterAt.includes(" ") && textAfterAt.length >= 0) {
        setMentionSearch(textAfterAt);
        setShowMentions(true);
        setSelectedMentionIndex(0);
      } else {
        setShowMentions(false);
      }
    } else {
      setShowMentions(false);
    }
  };

  // Insert mention
  const insertMention = (member: Member) => {
    if (!textareaRef.current) return;

    const cursorPosition = textareaRef.current.selectionStart;
    const textBeforeCursor = value.slice(0, cursorPosition);
    const textAfterCursor = value.slice(cursorPosition);

    const lastAtIndex = textBeforeCursor.lastIndexOf("@");
    const newText =
      textBeforeCursor.slice(0, lastAtIndex) +
      `@[${member.name}](${member.id}) ` +
      textAfterCursor;

    onChange(newText);
    setShowMentions(false);
    setMentionSearch("");

    // Focus back on textarea
    setTimeout(() => {
      textareaRef.current?.focus();
      const newPosition =
        lastAtIndex + `@[${member.name}](${member.id}) `.length;
      textareaRef.current?.setSelectionRange(newPosition, newPosition);
    }, 0);
  };

  // Handle keyboard navigation in mentions
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!showMentions) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedMentionIndex((prev) =>
        Math.min(prev + 1, filteredMembers.length - 1)
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedMentionIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && filteredMembers.length > 0) {
      e.preventDefault();
      insertMention(filteredMembers[selectedMentionIndex]);
    } else if (e.key === "Escape") {
      setShowMentions(false);
    }
  };

  // Insert markdown syntax
  const insertMarkdown = (before: string, after: string = before) => {
    if (!textareaRef.current) return;

    const start = textareaRef.current.selectionStart;
    const end = textareaRef.current.selectionEnd;
    const selectedText = value.substring(start, end);

    const newText =
      value.substring(0, start) +
      before +
      selectedText +
      after +
      value.substring(end);

    onChange(newText);

    // Set cursor position
    setTimeout(() => {
      const newPosition = start + before.length + selectedText.length;
      textareaRef.current?.setSelectionRange(newPosition, newPosition);
      textareaRef.current?.focus();
    }, 0);
  };

  // Handle Ctrl+Enter to submit
  useEffect(() => {
    const handleCtrlEnter = (e: Event) => {
      const keyboardEvent = e as KeyboardEvent;
      if (
        (keyboardEvent.ctrlKey || keyboardEvent.metaKey) &&
        keyboardEvent.key === "Enter"
      ) {
        keyboardEvent.preventDefault();
        if (value.trim()) {
          onSubmit();
        }
      }
    };

    const textarea = textareaRef.current;
    textarea?.addEventListener("keydown", handleCtrlEnter);

    return () => {
      textarea?.removeEventListener("keydown", handleCtrlEnter);
    };
  }, [value, onSubmit]);

  // Render preview (simplified markdown, built as React nodes: no innerHTML)
  const renderPreview = () => (
    <div className="prose prose-sm max-w-none break-words">
      {renderCommentPreview(value)}
    </div>
  );

  return (
    <div className="space-y-2">
      <Tabs defaultValue="write" className="w-full">
        <div className="flex items-center justify-between mb-2">
          <TabsList>
            <TabsTrigger value="write">{t("documents.comments.editor.write")}</TabsTrigger>
            <TabsTrigger value="preview">{t("documents.comments.editor.preview")}</TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => insertMarkdown("**")}
              title={t("documents.comments.editor.bold")}
            >
              <Bold className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => insertMarkdown("*")}
              title={t("documents.comments.editor.italic")}
            >
              <Italic className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                const start = textareaRef.current?.selectionStart || 0;
                const lineStart = value.lastIndexOf("\n", start - 1) + 1;
                const newText =
                  value.substring(0, lineStart) +
                  "- " +
                  value.substring(lineStart);
                onChange(newText);
              }}
              title={t("documents.comments.editor.list")}
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => insertMarkdown("[", "](url)")}
              title={t("documents.comments.editor.link")}
            >
              <LinkIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <TabsContent value="write" className="mt-0 relative">
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder ?? t("documents.comments.editor.placeholder")}
            className="min-h-[100px] resize-none"
            disabled={isSubmitting}
          />

          {showMentions && filteredMembers.length > 0 && (
            <div className="absolute z-50 mt-1 w-64 rounded-md border bg-popover p-1 shadow-md">
              <ScrollArea className="max-h-60">
                {filteredMembers.map((member, index) => (
                  <button
                    key={member.id}
                    type="button"
                    className={`w-full px-2 py-1.5 text-left text-sm rounded-sm hover:bg-accent ${
                      index === selectedMentionIndex ? "bg-accent" : ""
                    }`}
                    onClick={() => insertMention(member)}
                  >
                    <div className="font-medium">{member.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {member.email}
                    </div>
                  </button>
                ))}
              </ScrollArea>
            </div>
          )}
        </TabsContent>

        <TabsContent value="preview" className="mt-0">
          <div className="min-h-[100px] rounded-md border p-3 text-sm">
            {value ? (
              renderPreview()
            ) : (
              <span className="text-muted-foreground">
                {t("documents.comments.editor.nothingToPreview")}
              </span>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {t("documents.comments.editor.hint")}
        </span>
      </div>

      <div className="flex gap-2">
        <Button
          onClick={onSubmit}
          disabled={!value.trim() || isSubmitting}
          className="flex-1"
        >
          {isSubmitting
            ? t("documents.comments.editor.sending")
            : (submitLabel ?? t("documents.comments.editor.submit"))}
        </Button>
        {showCancel && (
          <Button onClick={onCancel} variant="outline" disabled={isSubmitting}>
            {t("documents.comments.editor.cancel")}
          </Button>
        )}
      </div>
    </div>
  );
});

CommentEditor.displayName = "CommentEditor";
