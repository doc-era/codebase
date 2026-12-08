import { Fragment, type ReactNode } from "react";

/**
 * Safe renderers for user-controlled text. They build React elements and never
 * use innerHTML, so any HTML in the input is shown as plain text.
 */

const MENTION_REGEX = /@\[([^\]]+)\]\(([^)]+)\)/g;
// **bold** first, then *italic* (same precedence the old regex chain had).
const INLINE_MARKDOWN_REGEX = /\*\*(.+?)\*\*|\*(.+?)\*/g;

/** Renders **bold** and *italic* as elements; everything else stays text. */
export function renderInlineMarkdown(text: string, keyPrefix = "md"): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  INLINE_MARKDOWN_REGEX.lastIndex = 0;

  while ((match = INLINE_MARKDOWN_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const key = `${keyPrefix}-${match.index}`;
    if (match[1] !== undefined) {
      nodes.push(<strong key={key}>{match[1]}</strong>);
    } else {
      nodes.push(<em key={key}>{match[2]}</em>);
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

/** Renders comment text: @[Name](id) mentions plus inline bold/italic. */
export function renderCommentContent(content: string, keyPrefix = "c"): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  const mentionRegex = new RegExp(MENTION_REGEX.source, "g");

  while ((match = mentionRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <Fragment key={`${keyPrefix}-t-${lastIndex}`}>
          {renderInlineMarkdown(
            content.slice(lastIndex, match.index),
            `${keyPrefix}-${lastIndex}`
          )}
        </Fragment>
      );
    }
    nodes.push(
      <span
        key={`${keyPrefix}-m-${match.index}`}
        className="text-primary font-medium"
      >
        @{match[1]}
      </span>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    nodes.push(
      <Fragment key={`${keyPrefix}-t-${lastIndex}`}>
        {renderInlineMarkdown(content.slice(lastIndex), `${keyPrefix}-${lastIndex}`)}
      </Fragment>
    );
  }
  return nodes;
}

/**
 * Comment preview: like renderCommentContent, but lines starting with "- "
 * become list items and other lines are separated by line breaks.
 */
export function renderCommentPreview(content: string): ReactNode[] {
  return content.split("\n").map((line, i) => {
    if (line.startsWith("- ")) {
      return <li key={`l-${i}`}>{renderCommentContent(line.slice(2), `l${i}`)}</li>;
    }
    return (
      <Fragment key={`l-${i}`}>
        {i > 0 && <br />}
        {renderCommentContent(line, `l${i}`)}
      </Fragment>
    );
  });
}

const MARK_TOKEN_REGEX = /(<mark>|<\/mark>)/;

/**
 * Renders a search snippet produced by Postgres ts_headline, where matches are
 * wrapped in <mark>...</mark>. Only those markers become <mark> elements; any
 * other markup (e.g. from the extracted document text) is shown as text.
 */
export function renderHighlightedSnippet(snippet: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let highlighted = false;

  snippet.split(MARK_TOKEN_REGEX).forEach((part, i) => {
    if (part === "<mark>") {
      highlighted = true;
    } else if (part === "</mark>") {
      highlighted = false;
    } else if (part) {
      nodes.push(highlighted ? <mark key={i}>{part}</mark> : part);
    }
  });
  return nodes;
}
