"use client";

import { useHubspotForm } from "next-hubspot";

export function ContactForm() {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _hubspot = useHubspotForm({
    portalId: "50642524",
    formId: "175b687d-c967-40e4-820c-4020ee78dd1b",
    target: "#hubspot-form-wrapper",
  });

  return (
    <div className="space-y-6">
      <div id="hubspot-form-wrapper"></div>
    </div>
  );
}
