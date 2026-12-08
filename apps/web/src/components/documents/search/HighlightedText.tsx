import { cn } from "@/lib/utils";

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
            className={cn(
              "bg-de-warning-soft dark:bg-yellow-900 px-0.5 text-foreground rounded font-semibold"
            )}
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
