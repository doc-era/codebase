"use client";

import { useRef, useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface CodeInputProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

export function CodeInput({
  length = 6,
  value,
  onChange,
  disabled = false,
  className,
}: CodeInputProps) {
  const [focusedIndex, setFocusedIndex] = useState(0);
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  const values = value
    .split("")
    .concat(Array(length).fill(""))
    .slice(0, length);

  useEffect(() => {
    if (inputsRef.current[focusedIndex]) {
      inputsRef.current[focusedIndex]?.focus();
    }
  }, [focusedIndex]);

  const handleChange = (index: number, digit: string) => {
    if (disabled) return;

    // Only allow digits
    const sanitized = digit.replace(/\D/g, "");
    if (!sanitized) {
      // Handle backspace
      const newValue = values.filter((_, i) => i !== index).join("");
      onChange(newValue);
      if (index > 0) {
        setFocusedIndex(index - 1);
      }
      return;
    }

    const newValues = [...values];
    newValues[index] = sanitized[sanitized.length - 1]; // Take last digit if multiple
    const newValue = newValues.join("").replace(/\s/g, "");
    onChange(newValue);

    // Move to next input
    if (index < length - 1 && sanitized) {
      setFocusedIndex(index + 1);
    }
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !values[index] && index > 0) {
      setFocusedIndex(index - 1);
    } else if (e.key === "ArrowLeft" && index > 0) {
      setFocusedIndex(index - 1);
    } else if (e.key === "ArrowRight" && index < length - 1) {
      setFocusedIndex(index + 1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text");
    const digits = pastedData.replace(/\D/g, "").slice(0, length);
    onChange(digits);
    setFocusedIndex(Math.min(digits.length, length - 1));
  };

  return (
    <div className={cn("flex gap-2 justify-center", className)}>
      {Array.from({ length }).map((_, index) => (
        <Input
          key={index}
          ref={(el: HTMLInputElement | null) => {
            if (el) {
              inputsRef.current[index] = el;
            }
          }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={values[index] || ""}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          onFocus={() => setFocusedIndex(index)}
          disabled={disabled}
          className={cn(
            "w-12 h-14 text-center text-2xl font-bold",
            "focus:ring-2 focus:ring-primary",
            disabled && "opacity-50 cursor-not-allowed"
          )}
        />
      ))}
    </div>
  );
}
