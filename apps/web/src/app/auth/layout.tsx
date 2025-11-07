import { ReactNode, Suspense } from "react";

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <div className="h-dvh lg:grid lg:grid-cols-2">{children}</div>
    </Suspense>
  );
}
