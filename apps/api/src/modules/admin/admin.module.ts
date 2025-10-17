import { Module } from '@nestjs/common';
import { AdminAuthModule } from './modules/auth/auth.module';
import { AdminPermissionsModule } from './modules/permissions/permissions.module';
import { AdminsModule } from './modules/admins/admins.module';
import { SequelizeModule } from '@nestjs/sequelize';
import { Admin } from '../../database/models/admin.model';

@Module({
  imports: [
    SequelizeModule.forFeature([Admin]),
    AdminAuthModule,
    AdminPermissionsModule,
    AdminsModule,
  ],
  controllers: [],
  providers: [],
})
export class AdminModule {}
