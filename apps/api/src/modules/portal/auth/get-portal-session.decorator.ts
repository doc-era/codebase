import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { PortalSession } from './portal-jwt.strategy';

export const GetPortalSession = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): PortalSession =>
    ctx.switchToHttp().getRequest().user,
);
