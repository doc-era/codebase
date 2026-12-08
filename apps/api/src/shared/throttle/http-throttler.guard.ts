import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Global rate limit for HTTP requests only. @golevelup/nestjs-rabbitmq runs
 * global guards on message handlers too, where the stock ThrottlerGuard
 * crashes (it sets rate-limit headers on a response that does not exist).
 */
@Injectable()
export class HttpThrottlerGuard extends ThrottlerGuard {
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    return super.shouldSkip(context);
  }
}
