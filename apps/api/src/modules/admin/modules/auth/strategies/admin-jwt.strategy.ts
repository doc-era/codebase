import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { Admin } from '../../../../../database/models/admin.model';
import {
  ADMIN_TOKEN_AUDIENCE,
  getJwtSecret,
  JWT_ALGORITHM,
} from '../../../../../shared/auth/jwt-config';

@Injectable()
export class AdminJwtStrategy extends PassportStrategy(Strategy, 'admin-jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(),
      algorithms: [JWT_ALGORITHM],
      // User tokens carry aud=user and are rejected here
      audience: ADMIN_TOKEN_AUDIENCE,
    });
  }

  async validate(payload: any) {
    const admin = await Admin.findByPk(payload.sub);

    if (!admin) {
      throw new UnauthorizedException('Administrador não encontrado');
    }

    if (!admin.isActive) {
      throw new UnauthorizedException('Conta está desativada');
    }

    return {
      id: admin.id,
      email: admin.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
      isActive: admin.isActive,
    };
  }
}
