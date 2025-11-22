import { randomUUID } from 'node:crypto';
import User, { UserAttributes } from '../../src/database/models/user.model';

/**
 * Generates a valid CPF (Cadastro de Pessoas Físicas) with correct check digits
 * @returns A valid CPF string (11 digits, no formatting)
 */
function generateValidCPF(): string {
  // Generate 9 random digits
  const digits: number[] = [];
  for (let i = 0; i < 9; i++) {
    digits.push(Math.floor(Math.random() * 10));
  }

  // Calculate first check digit
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += digits[i] * (10 - i);
  }
  let checkDigit = 11 - (sum % 11);
  if (checkDigit >= 10) checkDigit = 0;
  digits.push(checkDigit);

  // Calculate second check digit
  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += digits[i] * (11 - i);
  }
  checkDigit = 11 - (sum % 11);
  if (checkDigit >= 10) checkDigit = 0;
  digits.push(checkDigit);

  // Ensure it's not an invalid CPF (all digits equal)
  const cpfString = digits.join('');
  if (/^(\d)\1{10}$/.test(cpfString)) {
    // If all digits are equal, regenerate
    return generateValidCPF();
  }

  return cpfString;
}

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
    cpf: generateValidCPF(),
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
