import { randomUUID } from 'node:crypto';
import User, { UserAttributes } from '../../src/database/models/user.model';

export const buildUser = ({ data }: { data?: Partial<UserAttributes> }) => {
  // Generate random phone number to avoid collisions
  const randomPhone = `+1${Math.floor(Math.random() * 9000000000) + 1000000000}`;

  return User.build({
    email: `${randomUUID()}@test.com`,
    password: 'password',
    firstName: 'Test',
    lastName: 'User',
    phone: randomPhone,
    dateOfBirth: new Date('1990-01-01'),
    emailVerifiedAt: new Date(),
    phoneVerifiedAt: new Date(),
    isActive: true,
    lastLoginAt: new Date(),
    emailVerificationToken: randomUUID(),
    emailVerificationExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
    passwordResetToken: randomUUID(),
    passwordResetExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
    phoneVerificationToken: String(Math.floor(100000 + Math.random() * 900000)),
    phoneVerificationExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
    lastPasswordChangedAt: new Date(),
    failedLoginAttempts: 0,
    ...data,
  });
};

export const createUser = async ({
  data,
}: {
  data?: Partial<UserAttributes>;
} = {}): Promise<User> => {
  return await buildUser({ data }).save();
};
