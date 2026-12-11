import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { User } from '../../../../../database/models/user.model';
import {
  getJwtSecret,
  JWT_ALGORITHM,
  USER_TOKEN_AUDIENCE,
} from '../../../../../shared/auth/jwt-config';
import { fromAuthCookie } from '../../../../../shared/auth/auth-cookies';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      // Bearer header first (scripts, external callers; kept during the
      // cookie migration), then the httpOnly session cookie set at login
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        fromAuthCookie('user'),
      ]),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(),
      algorithms: [JWT_ALGORITHM],
      // Admin tokens carry aud=admin and are rejected here
      audience: USER_TOKEN_AUDIENCE,
    });
  }

  async validate(payload: any) {
    const user = await User.findByPk(payload.sub);

    if (!user) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'errors.auth.userNotFound',
      );
    }

    if (!user.isActive) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'errors.auth.accountDisabled',
      );
    }

    // Reject token if password was changed after token was issued
    if (user.lastPasswordChangedAt) {
      const tokenIssuedAt = new Date(payload.iat * 1000);
      if (tokenIssuedAt < user.lastPasswordChangedAt) {
        throw new AppException(
          HttpStatus.UNAUTHORIZED,
          'errors.auth.sessionPasswordChanged',
        );
      }
    }

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isActive: user.isActive,
    };
  }
}
