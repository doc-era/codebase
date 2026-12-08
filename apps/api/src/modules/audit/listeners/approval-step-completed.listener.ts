import { Injectable } from '@nestjs/common';
import { DoceraSubscribe } from '../../events/docera-subscribe.decorator';
import { APPROVAL_EXCHANGE } from '../../events/exchanges';

/**
 * No longer records anything: the HTTP route that causes this event is
 * recorded by AuditInterceptor (see audit-routes.ts) with who, IP and place.
 *
 * It stays subscribed only to drain its existing RabbitMQ queue. Once that
 * queue is deleted from the broker, delete this file and its provider.
 */
@Injectable()
export class ApprovalStepCompletedAuditListener {
  @DoceraSubscribe({
    exchange: APPROVAL_EXCHANGE,
    routingKey: 'approval.step.completed',
    queue: 'approval.step.completed.audit',
  })
  public async handle(): Promise<void> {
    // Intentionally empty (see above).
  }
}
