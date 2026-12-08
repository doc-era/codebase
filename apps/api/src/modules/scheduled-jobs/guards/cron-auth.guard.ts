import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';

/** Constant-time string comparison (length is the only thing that leaks). */
export const secretsMatch = (received: unknown, expected: string): boolean => {
  if (typeof received !== 'string' || !received) return false;

  const a = Buffer.from(received, 'utf8');
  const b = Buffer.from(expected, 'utf8');

  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
};

@Injectable()
export class CronAuthGuard implements CanActivate {
  constructor(private configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const cronSecret = request.headers['x-cron-secret'];
    const expectedSecret = this.configService.get<string>('CRON_SECRET_KEY');

    if (!expectedSecret) {
      throw new UnauthorizedException(
        'Cron secret key not configured in environment',
      );
    }

    if (!secretsMatch(cronSecret, expectedSecret)) {
      throw new UnauthorizedException('Invalid cron secret');
    }

    return true;
  }
}
