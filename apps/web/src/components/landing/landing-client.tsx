"use client";

/**
 * Small client islands for the public (server-rendered) pages: buttons and
 * links that need hooks for navigation or analytics tracking.
 */
import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useGoogleAnalytics } from "@/hooks/use-google-analytics";
import { useCTAButtonClick } from "@/hooks/use-cta-button-click";

/** "Start free trial" button: tracks the click, then goes to the dashboard or login. */
export function TrialCTAButton({
  ctaName,
  ctaLocation,
  className,
  children,
}: {
  ctaName: string;
  ctaLocation: string;
  className?: string;
  children: ReactNode;
}) {
  const { trackCTAClick, trackTrialStart } = useGoogleAnalytics();
  const { handleCTAButtonClick } = useCTAButtonClick(() => {
    trackCTAClick(ctaName, ctaLocation);
    trackTrialStart();
  });

  return (
    <button type="button" onClick={handleCTAButtonClick} className={className}>
      {children}
    </button>
  );
}

/** In-page link to the pricing section that records a pricing view. */
export function PricingNavLink({ className, children }: { className?: string; children: ReactNode }) {
  const { trackPricingView } = useGoogleAnalytics();
  return (
    <a href="#planos" className={className} onClick={() => trackPricingView()}>
      {children}
    </a>
  );
}

/** Footer link that records which link was clicked. */
export function FooterLink({ name, href, className }: { name: string; href: string; className?: string }) {
  const { trackFooterLinkClick } = useGoogleAnalytics();
  return (
    <Link href={href} className={className} onClick={() => trackFooterLinkClick(name)}>
      {name}
    </Link>
  );
}

/** Sends a GA page_view once on mount. */
export function TrackPageView({ title }: { title: string }) {
  const { trackPageView } = useGoogleAnalytics();
  useEffect(() => {
    trackPageView(title);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
