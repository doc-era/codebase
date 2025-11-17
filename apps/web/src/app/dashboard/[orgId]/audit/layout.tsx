"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { FileText, Shield } from "lucide-react";
import { use } from "react";

const auditTabs = [
  {
    title: "Logs",
    href: (orgId: string) => `/dashboard/${orgId}/audit/info`,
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
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 shadow-sm">
        <div className="flex h-14 items-center px-4 @[600px]:px-6">
          <nav className="flex gap-4 sm:gap-6 overflow-x-auto">
            {auditTabs.map((tab) => {
              const href = tab.href(orgId);
              const isActive = pathname === href;

              return (
                <Link
                  key={tab.title}
                  href={href}
                  className={cn(
                    "group relative flex items-center gap-2 whitespace-nowrap border-b-2 px-2 sm:px-3 pb-3 pt-2 text-sm font-medium transition-all duration-200",
                    isActive
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground hover:border-muted"
                  )}
                >
                  <tab.icon className={cn(
                    "h-4 w-4 transition-colors duration-200",
                    isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                  )} />
                  {tab.title}
                  {isActive && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-t-full" />
                  )}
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
