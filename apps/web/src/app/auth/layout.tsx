import { ReactNode } from "react";

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return <div className="h-dvh lg:grid lg:grid-cols-2">{children}</div>;
}
