import { GoogleAnalytics, GoogleTagManager } from "@next/third-parties/google";
import { env } from "next-runtime-env";

export const GoogleMarketingTools = () => {
  const gtmId = env("NEXT_PUBLIC_GOOGLE_TAG_MANAGER_ID");
  const googleAnalyticsId = env("NEXT_PUBLIC_GOOGLE_ANALYTICS_ID");

  return (
    <>
      {gtmId && <GoogleTagManager gtmId={gtmId} />}
      {googleAnalyticsId && <GoogleAnalytics gaId={googleAnalyticsId} />}
    </>
  );
};
