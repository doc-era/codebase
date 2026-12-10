import { Suspense } from "react";
import { SetPasswordForm } from "@/components/set-password-form";

export default function ActivatePage() {
  return (
    <Suspense>
      <SetPasswordForm mode="activate" />
    </Suspense>
  );
}
