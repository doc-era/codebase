import { sendGAEvent } from "@next/third-parties/google";

export const useGoogleAnalytics = () => {
  const trackEvent = (eventName: string, params?: Record<string, unknown>) => {
    sendGAEvent("event", eventName, params || {});
  };

  // Conversion events (GA4 recommended events)
  const trackSignUp = (method?: string) => {
    trackEvent("sign_up", { method });
  };

  const trackLogin = (method?: string) => {
    trackEvent("login", { method });
  };

  const trackPurchase = (
    value?: number,
    currency?: string,
    transaction_id?: string
  ) => {
    trackEvent("purchase", {
      value,
      currency,
      transaction_id,
    });
  };

  const trackBeginCheckout = (value?: number, currency?: string) => {
    trackEvent("begin_checkout", {
      value,
      currency,
    });
  };

  // Engagement events
  const trackPageView = (page_title?: string, page_location?: string) => {
    trackEvent("page_view", {
      page_title,
      page_location,
    });
  };

  const trackScroll = (depth_percentage: number) => {
    trackEvent("scroll_depth", {
      depth_percentage,
    });
  };

  const trackSearch = (search_term: string) => {
    trackEvent("search", {
      search_term,
    });
  };

  const trackClick = (link_url?: string, link_text?: string) => {
    trackEvent("click", {
      link_url,
      link_text,
    });
  };

  // Custom business events
  const trackCTAClick = (cta_name: string, cta_location?: string) => {
    trackEvent("cta_click", {
      cta_name,
      cta_location,
    });
  };

  const trackFeatureView = (feature_name: string) => {
    trackEvent("feature_view", {
      feature_name,
    });
  };

  const trackFeatureTabClick = (feature_name: string) => {
    trackEvent("feature_tab_click", {
      feature_name,
    });
  };

  const trackPricingView = () => {
    trackEvent("pricing_view");
  };

  const trackTrialStart = () => {
    trackEvent("trial_start");
  };

  const trackDemoClick = () => {
    trackEvent("demo_click");
  };

  const trackFooterLinkClick = (link_name: string) => {
    trackEvent("footer_link_click", {
      link_name,
    });
  };

  // Authentication events
  const trackLoginStart = () => {
    trackEvent("login_start");
  };

  const trackLoginSubmit = () => {
    trackEvent("login_submit");
  };

  const trackLoginSuccess = () => {
    trackEvent("login_success");
  };

  const trackLoginError = (error_code?: string) => {
    trackEvent("login_error", {
      error_code,
    });
  };

  const trackRegisterStart = () => {
    trackEvent("register_start");
  };

  const trackRegisterSubmit = () => {
    trackEvent("register_submit");
  };

  const trackRegisterSuccess = () => {
    trackEvent("register_success");
  };

  const trackRegisterError = (error_code?: string) => {
    trackEvent("register_error", {
      error_code,
    });
  };

  const trackForgotPasswordClick = () => {
    trackEvent("forgot_password_click");
  };

  const trackTermsView = () => {
    trackEvent("terms_view");
  };

  const trackEmailConfirmationView = () => {
    trackEvent("email_confirmation_view");
  };

  const trackEmailConfirmationSuccess = () => {
    trackEvent("email_confirmation_success");
  };

  const trackEmailConfirmationError = (error_code?: string) => {
    trackEvent("email_confirmation_error", {
      error_code,
    });
  };

  // Document management events
  const trackDocumentUpload = (file_type?: string, file_size?: number) => {
    trackEvent("document_upload", {
      file_type,
      file_size,
    });
  };

  const trackDocumentView = (document_id?: string) => {
    trackEvent("document_view", {
      document_id,
    });
  };

  const trackDocumentDownload = (document_id?: string) => {
    trackEvent("document_download", {
      document_id,
    });
  };

  const trackDocumentShare = (document_id?: string) => {
    trackEvent("document_share", {
      document_id,
    });
  };

  const trackDocumentDelete = (document_id?: string) => {
    trackEvent("document_delete", {
      document_id,
    });
  };

  // Organization events
  const trackOrganizationCreate = () => {
    trackEvent("organization_create");
  };

  const trackOrganizationSwitch = (organization_id?: string) => {
    trackEvent("organization_switch", {
      organization_id,
    });
  };

  const trackUserInvite = () => {
    trackEvent("user_invite");
  };

  // Error tracking
  const trackError = (error_message: string, error_location?: string) => {
    trackEvent("error", {
      error_message,
      error_location,
    });
  };

  const trackAPIError = (error_code: string, error_message: string) => {
    trackEvent("api_error", {
      error_code,
      error_message,
    });
  };

  const trackValidationError = (field_name: string, error_message: string) => {
    trackEvent("validation_error", {
      field_name,
      error_message,
    });
  };

  return {
    trackEvent,
    // Conversion events
    trackSignUp,
    trackLogin,
    trackPurchase,
    trackBeginCheckout,
    // Engagement events
    trackPageView,
    trackScroll,
    trackSearch,
    trackClick,
    // Custom business events
    trackCTAClick,
    trackFeatureView,
    trackFeatureTabClick,
    trackPricingView,
    trackTrialStart,
    trackDemoClick,
    trackFooterLinkClick,
    // Authentication events
    trackLoginStart,
    trackLoginSubmit,
    trackLoginSuccess,
    trackLoginError,
    trackRegisterStart,
    trackRegisterSubmit,
    trackRegisterSuccess,
    trackRegisterError,
    trackForgotPasswordClick,
    trackTermsView,
    trackEmailConfirmationView,
    trackEmailConfirmationSuccess,
    trackEmailConfirmationError,
    // Document management events
    trackDocumentUpload,
    trackDocumentView,
    trackDocumentDownload,
    trackDocumentShare,
    trackDocumentDelete,
    // Organization events
    trackOrganizationCreate,
    trackOrganizationSwitch,
    trackUserInvite,
    // Error tracking
    trackError,
    trackAPIError,
    trackValidationError,
  };
};
