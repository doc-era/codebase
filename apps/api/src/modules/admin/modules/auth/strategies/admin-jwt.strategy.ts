import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { Admin } from '../../../../../database/models/admin.model';

@Injectable()
export class AdminJwtStrategy extends PassportStrategy(Strategy, 'admin-jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_PRIVATE_KEY || 'secret',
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
