import { ReactNode } from "react";

interface AdminAuthLayoutProps {
  children: ReactNode;
}

export default function AdminAuthLayout({ children }: AdminAuthLayoutProps) {
  return <div className="h-dvh lg:grid lg:grid-cols-2">{children}</div>;
}
