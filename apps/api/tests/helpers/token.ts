import * as jwt from 'jsonwebtoken';

export const generateValidToken = (userId: string, email: string) =>
  jwt.sign({ sub: userId, email }, process.env.JWT_PRIVATE_KEY || 'secret', {
    expiresIn: '24h',
  });
