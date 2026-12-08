/**
 * Thrown for webhook payloads that can never be processed, however often
 * Stripe re-delivers them (e.g. an invoice that belongs to no subscription).
 * The webhook controller logs these and answers 200 so Stripe stops retrying;
 * every other error becomes a 5xx and Stripe retries the event.
 */
export class NonRetryableWebhookError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NonRetryableWebhookError';
  }
}
