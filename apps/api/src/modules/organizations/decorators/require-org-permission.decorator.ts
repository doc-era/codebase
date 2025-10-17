import { SetMetadata } from '@nestjs/common';
import { REQUIRED_ORG_PERMISSIONS_KEY } from '../guards/organization-permissions.guard';

export const RequireOrgPermission = (...permissions: string[]) =>
  SetMetadata(REQUIRED_ORG_PERMISSIONS_KEY, permissions);
