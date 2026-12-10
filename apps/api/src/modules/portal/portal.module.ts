import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { PortalAuthGuard } from './auth/portal-auth.guard';
import { PortalJwtStrategy } from './auth/portal-jwt.strategy';

@Module({
  imports: [PassportModule],
  providers: [PortalJwtStrategy, PortalAuthGuard],
  exports: [PortalAuthGuard],
})
export class PortalModule {}
