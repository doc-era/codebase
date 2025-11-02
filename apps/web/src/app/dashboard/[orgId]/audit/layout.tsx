"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { FileText, Shield } from "lucide-react";
import { use } from "react";

const auditTabs = [
  {
    title: "Logs",
    href: (orgId: string) => `/dashboard/${orgId}/audit/logs`,
    icon: FileText,
  },
  {
    title: "Segurança",
    href: (orgId: string) => `/dashboard/${orgId}/audit/security`,
    icon: Shield,
  },
];

type Props = {
  children: React.ReactNode;
  params: Promise<{ orgId: string }>;
};
export default function AuditLayout({ children, params }: Props) {
  const { orgId } = use(params);
  const pathname = usePathname();

  return (
    <div className="flex-1 overflow-hidden">
      {/* Tabs Navigation */}
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex h-14 items-center px-4 @[600px]:px-6">
          <nav className="flex gap-6 overflow-x-auto">
            {auditTabs.map((tab) => {
              const href = tab.href(orgId);
              const isActive = pathname === href;

              return (
                <Link
                  key={tab.title}
                  href={href}
                  className={cn(
                    "flex items-center gap-2 whitespace-nowrap border-b-2 px-1 pb-3 pt-2 text-sm font-medium transition-colors hover:text-foreground",
                    isActive
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground"
                  )}
                >
                  <tab.icon className="h-4 w-4" />
                  {tab.title}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Page Content */}
      <div className="flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}
