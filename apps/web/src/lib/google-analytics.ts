import { sendGAEvent } from "@next/third-parties/google";

// Helper function to set user properties
export const setUserProperties = (properties: Record<string, unknown>) => {
  sendGAEvent("config", "GA_MEASUREMENT_ID", {
    custom_map: properties,
  });
};

// Helper function to set user ID
export const setUserId = (userId: string) => {
  sendGAEvent("config", "GA_MEASUREMENT_ID", {
    user_id: userId,
  });
};

// Helper function to track page engagement time
export const trackPageEngagement = (engagementTimeMsec: number) => {
  sendGAEvent("event", "page_engagement", {
    engagement_time_msec: engagementTimeMsec,
  });
};

// Helper function to track scroll depth
export const trackScrollDepth = (depthPercentage: number) => {
  sendGAEvent("event", "scroll_depth", {
    depth_percentage: depthPercentage,
  });
};

// Helper function to track outbound link clicks
export const trackOutboundLink = (linkUrl: string, linkText?: string) => {
  sendGAEvent("event", "click", {
    link_url: linkUrl,
    link_text: linkText,
  });
};

// Helper function to track form interactions
export const trackFormStart = (formName: string) => {
  sendGAEvent("event", "form_start", {
    form_name: formName,
  });
};

export const trackFormSubmit = (formName: string) => {
  sendGAEvent("event", "form_submit", {
    form_name: formName,
  });
};

export const trackFormError = (formName: string, errorMessage: string) => {
  sendGAEvent("event", "form_error", {
    form_name: formName,
    error_message: errorMessage,
  });
};

// Helper function to track video interactions
export const trackVideoPlay = (videoTitle: string, videoUrl?: string) => {
  sendGAEvent("event", "video_play", {
    video_title: videoTitle,
    video_url: videoUrl,
  });
};

export const trackVideoComplete = (videoTitle: string, videoUrl?: string) => {
  sendGAEvent("event", "video_complete", {
    video_title: videoTitle,
    video_url: videoUrl,
  });
};

// Helper function to track file downloads
export const trackFileDownload = (
  fileName: string,
  fileType?: string,
  fileSize?: number
) => {
  sendGAEvent("event", "file_download", {
    file_name: fileName,
    file_type: fileType,
    file_size: fileSize,
  });
};

// Helper function to track social media interactions
export const trackSocialShare = (platform: string, contentTitle?: string) => {
  sendGAEvent("event", "share", {
    method: platform,
    content_type: "article",
    item_id: contentTitle,
  });
};

// Helper function to track newsletter signup
export const trackNewsletterSignup = (source?: string) => {
  sendGAEvent("event", "newsletter_signup", {
    source,
  });
};

// Helper function to track trial conversion
export const trackTrialConversion = (trialType: string, value?: number) => {
  sendGAEvent("event", "trial_conversion", {
    trial_type: trialType,
    value,
  });
};

// Helper function to track subscription events
export const trackSubscriptionStart = (planName: string, value?: number) => {
  sendGAEvent("event", "subscription_start", {
    plan_name: planName,
    value,
  });
};

export const trackSubscriptionCancel = (planName: string, reason?: string) => {
  sendGAEvent("event", "subscription_cancel", {
    plan_name: planName,
    cancel_reason: reason,
  });
};

// Helper function to track feature usage
export const trackFeatureUsage = (featureName: string, usageCount?: number) => {
  sendGAEvent("event", "feature_usage", {
    feature_name: featureName,
    usage_count: usageCount,
  });
};

// Helper function to track support interactions
export const trackSupportTicket = (ticketType: string, priority?: string) => {
  sendGAEvent("event", "support_ticket", {
    ticket_type: ticketType,
    priority,
  });
};

export const trackSupportChat = () => {
  sendGAEvent("event", "support_chat");
};

// Helper function to track onboarding events
export const trackOnboardingStart = () => {
  sendGAEvent("event", "onboarding_start");
};

export const trackOnboardingComplete = (stepsCompleted: number) => {
  sendGAEvent("event", "onboarding_complete", {
    steps_completed: stepsCompleted,
  });
};

export const trackOnboardingStep = (stepName: string, stepNumber: number) => {
  sendGAEvent("event", "onboarding_step", {
    step_name: stepName,
    step_number: stepNumber,
  });
};
