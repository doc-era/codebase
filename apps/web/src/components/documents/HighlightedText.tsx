interface HighlightedTextProps {
  parts: Array<{ text: string; highlight: boolean }>;
  className?: string;
}

export function HighlightedText({
  parts,
  className = "",
}: HighlightedTextProps) {
  return (
    <span className={className}>
      {parts.map((part, index) =>
        part.highlight ? (
          <span
            key={index}
            className="bg-yellow-200 dark:bg-yellow-900 px-0.5 rounded font-semibold"
          >
            {part.text}
          </span>
        ) : (
          <span key={index}>{part.text}</span>
        )
      )}
    </span>
  );
}
