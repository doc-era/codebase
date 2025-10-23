// Google Analytics Event Types

export interface GAEvent {
  event_name: string;
  parameters?: Record<string, any>;
}

// Conversion Events
export interface SignUpEvent {
  method?: string;
}

export interface LoginEvent {
  method?: string;
}

export interface PurchaseEvent {
  value?: number;
  currency?: string;
  transaction_id?: string;
}

export interface BeginCheckoutEvent {
  value?: number;
  currency?: string;
}

// Engagement Events
export interface PageViewEvent {
  page_title?: string;
  page_location?: string;
}

export interface ScrollEvent {
  depth_percentage: number;
}

export interface SearchEvent {
  search_term: string;
}

export interface ClickEvent {
  link_url?: string;
  link_text?: string;
}

// Custom Business Events
export interface CTAClickEvent {
  cta_name: string;
  cta_location?: string;
}

export interface FeatureViewEvent {
  feature_name: string;
}

export interface FeatureTabClickEvent {
  feature_name: string;
}

export interface PricingViewEvent {
  // No additional parameters needed
}

export interface TrialStartEvent {
  // No additional parameters needed
}

export interface DemoClickEvent {
  // No additional parameters needed
}

export interface FooterLinkClickEvent {
  link_name: string;
}

// Authentication Events
export interface LoginStartEvent {
  // No additional parameters needed
}

export interface LoginSubmitEvent {
  // No additional parameters needed
}

export interface LoginSuccessEvent {
  // No additional parameters needed
}

export interface LoginErrorEvent {
  error_code?: string;
}

export interface RegisterStartEvent {
  // No additional parameters needed
}

export interface RegisterSubmitEvent {
  // No additional parameters needed
}

export interface RegisterSuccessEvent {
  // No additional parameters needed
}

export interface RegisterErrorEvent {
  error_code?: string;
}

export interface ForgotPasswordClickEvent {
  // No additional parameters needed
}

export interface TermsViewEvent {
  // No additional parameters needed
}

export interface EmailConfirmationViewEvent {
  // No additional parameters needed
}

export interface EmailConfirmationSuccessEvent {
  // No additional parameters needed
}

export interface EmailConfirmationErrorEvent {
  error_code?: string;
}

// Document Management Events
export interface DocumentUploadEvent {
  file_type?: string;
  file_size?: number;
}

export interface DocumentViewEvent {
  document_id?: string;
}

export interface DocumentDownloadEvent {
  document_id?: string;
}

export interface DocumentShareEvent {
  document_id?: string;
}

export interface DocumentDeleteEvent {
  document_id?: string;
}

// Organization Events
export interface OrganizationCreateEvent {
  // No additional parameters needed
}

export interface OrganizationSwitchEvent {
  organization_id?: string;
}

export interface UserInviteEvent {
  // No additional parameters needed
}

// Error Tracking Events
export interface ErrorEvent {
  error_message: string;
  error_location?: string;
}

export interface APIErrorEvent {
  error_code: string;
  error_message: string;
}

export interface ValidationErrorEvent {
  field_name: string;
  error_message: string;
}

// Enhanced Ecommerce Events
export interface ViewItemEvent {
  item_id?: string;
  item_name?: string;
  category?: string;
  value?: number;
  currency?: string;
}

export interface AddToCartEvent {
  item_id?: string;
  item_name?: string;
  category?: string;
  value?: number;
  currency?: string;
}

export interface AddPaymentInfoEvent {
  payment_type?: string;
  value?: number;
  currency?: string;
}

// User Properties
export interface UserProperties {
  user_id?: string;
  organization_id?: string;
  user_role?: string;
  subscription_status?: "trial" | "active" | "cancelled" | "expired";
  plan_name?: string;
  signup_date?: string;
  last_login?: string;
}

// Form Events
export interface FormStartEvent {
  form_name: string;
}

export interface FormSubmitEvent {
  form_name: string;
}

export interface FormErrorEvent {
  form_name: string;
  error_message: string;
}

// Video Events
export interface VideoPlayEvent {
  video_title: string;
  video_url?: string;
}

export interface VideoCompleteEvent {
  video_title: string;
  video_url?: string;
}

// File Download Events
export interface FileDownloadEvent {
  file_name: string;
  file_type?: string;
  file_size?: number;
}

// Social Share Events
export interface SocialShareEvent {
  platform: string;
  content_title?: string;
}

// Newsletter Events
export interface NewsletterSignupEvent {
  source?: string;
}

// Trial Events
export interface TrialConversionEvent {
  trial_type: string;
  value?: number;
}

// Subscription Events
export interface SubscriptionStartEvent {
  plan_name: string;
  value?: number;
}

export interface SubscriptionCancelEvent {
  plan_name: string;
  cancel_reason?: string;
}

// Feature Usage Events
export interface FeatureUsageEvent {
  feature_name: string;
  usage_count?: number;
}

// Support Events
export interface SupportTicketEvent {
  ticket_type: string;
  priority?: string;
}

export interface SupportChatEvent {
  // No additional parameters needed
}

// Onboarding Events
export interface OnboardingStartEvent {
  // No additional parameters needed
}

export interface OnboardingCompleteEvent {
  steps_completed: number;
}

export interface OnboardingStepEvent {
  step_name: string;
  step_number: number;
}

// Page Engagement Events
export interface PageEngagementEvent {
  engagement_time_msec: number;
}

// Outbound Link Events
export interface OutboundLinkEvent {
  link_url: string;
  link_text?: string;
}
