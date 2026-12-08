import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Like AuthGuard('admin-jwt'), but lets the request through without a (valid)
 * session. req.user is the admin when the token is valid, null otherwise.
 */
@Injectable()
export class OptionalAdminJwtGuard extends AuthGuard('admin-jwt') {
  handleRequest<TUser = unknown>(_err: unknown, user: TUser): TUser | null {
    return user || null;
  }
}
