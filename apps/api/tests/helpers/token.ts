import { signUserAccessToken } from '../../src/shared/auth/jwt-config';

export const generateValidToken = (userId: string, email: string) =>
  signUserAccessToken({ sub: userId, email });
