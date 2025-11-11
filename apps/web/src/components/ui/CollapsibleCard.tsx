"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";

interface CollapsibleCardProps {
  id: string;
  header: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

export function CollapsibleCard({
  id,
  header,
  children,
  defaultOpen = true,
}: CollapsibleCardProps) {
  const [isOpen, setIsOpen] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(`collapsible-card-${id}`);
      if (saved !== null) {
        return saved === "true";
      }
    }
    return defaultOpen;
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem(`collapsible-card-${id}`, String(isOpen));
    }
  }, [id, isOpen]);

  return (
    <Card>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer">
            <div className="flex items-center justify-between w-full">
              <div className="flex-1">{header}</div>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform duration-200 flex-shrink-0 ml-2 ${
                  isOpen ? "transform rotate-180" : ""
                }`}
              />
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent>{children}</CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
