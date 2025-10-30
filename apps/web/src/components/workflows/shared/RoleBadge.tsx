"use client";

import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { OrganizationRole } from "@/types/approval-workflows";
import { cn } from "@/lib/utils";

interface RoleBadgeProps {
  role: Pick<OrganizationRole, "name" | "isSystemRole" | "description">;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function RoleBadge({ role, size = "md", className }: RoleBadgeProps) {
  const sizeClasses = {
    sm: "text-xs px-2 py-0.5",
    md: "text-sm px-2.5 py-1",
    lg: "text-base px-3 py-1.5",
  };

  const badge = (
    <Badge
      variant={role.isSystemRole ? "secondary" : "outline"}
      className={cn(sizeClasses[size], className)}
    >
      {role.name}
    </Badge>
  );

  if (role.description) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>{badge}</TooltipTrigger>
          <TooltipContent>
            <p className="max-w-xs">{role.description}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return badge;
}
