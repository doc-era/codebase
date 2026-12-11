"use client";

/**
 * Small client islands for the public (server-rendered) pages: buttons and
 * links that need hooks for navigation or analytics tracking.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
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
export function FooterLink({
  trackingName,
  href,
  className,
  children,
}: {
  /** Stable analytics id, not the (translated) visible label. */
  trackingName: string;
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const { trackFooterLinkClick } = useGoogleAnalytics();
  return (
    <Link href={href} className={className} onClick={() => trackFooterLinkClick(trackingName)}>
      {children}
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

/**
 * Header menu for narrow screens (section links + "Entrar"). A native <details>
 * so it opens without JS; this only closes it after a link is followed.
 */
export function LandingMobileMenu({ children }: { children: ReactNode }) {
  const t = useTranslations();
  const ref = useRef<HTMLDetailsElement>(null);
  return (
    <details
      ref={ref}
      className="group relative md:hidden"
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("a")) ref.current?.removeAttribute("open");
      }}
    >
      <summary
        aria-label={t("public.landing.nav.menu")}
        className="grid size-9 cursor-pointer list-none place-items-center rounded-de-sm text-de-ink hover:bg-de-surface-hover focus-visible:outline-2 focus-visible:outline-de-focus-ring [&::-webkit-details-marker]:hidden"
      >
        <Menu className="size-5 group-open:hidden" strokeWidth={1.75} aria-hidden="true" />
        <X className="hidden size-5 group-open:block" strokeWidth={1.75} aria-hidden="true" />
      </summary>
      {children}
    </details>
  );
}
