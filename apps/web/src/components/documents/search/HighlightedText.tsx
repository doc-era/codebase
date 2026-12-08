interface HighlightedTextProps {
  parts: Array<{ text: string; highlight: boolean }>;
  className?: string;
}

export function HighlightedText({ parts, className = "" }: HighlightedTextProps) {
  return (
    <span className={className}>
      {parts.map((part, index) =>
        part.highlight ? (
          <mark key={index} className="rounded-de-xs bg-de-warning-soft px-0.5 font-semibold text-de-ink">
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        )
      )}
    </span>
  );
}
