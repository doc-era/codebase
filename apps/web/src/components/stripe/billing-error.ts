import { isAxiosError } from "axios";

/**
 * Text for a failed billing action: the API's (already translated) message,
 * the Stripe.js message for card errors, or the given fallback.
 */
export function billingErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError<{ message?: string }>(error)) return error.response?.data?.message || fallback;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
