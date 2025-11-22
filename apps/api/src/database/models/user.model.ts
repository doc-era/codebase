import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  AllowNull,
  Unique,
  CreatedAt,
  UpdatedAt,
  DeletedAt,
  BeforeValidate,
  HasMany,
} from 'sequelize-typescript';
import OrganizationMember from './organization-member.model';
import { isValidCPF } from '../../shared/validators/document.validator';

export interface UserAttributes {
  id: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  cpf?: string | null;
  dateOfBirth?: Date | null;
  emailVerifiedAt?: Date | null;
  phoneVerifiedAt?: Date | null;
  isActive: boolean;
  lastLoginAt?: Date | null;
  emailVerificationToken?: string | null;
  emailVerificationExpiresAt?: Date | null;
  passwordResetToken?: string | null;
  passwordResetExpiresAt?: Date | null;
  phoneVerificationToken?: string | null;
  phoneVerificationExpiresAt?: Date | null;
  lastPasswordChangedAt?: Date | null;
  failedLoginAttempts: number;
  lockedUntil?: Date | null;
  timezone: string;
  language: string;
  profileImageUrl?: string | null;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

@Table({
  tableName: 'users',
  timestamps: true,
  paranoid: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['email'],
      name: 'users_email_unique',
    },
    {
      unique: true,
      fields: ['phone'],
      name: 'users_phone_unique',
    },
    {
      unique: true,
      fields: ['cpf'],
      name: 'users_cpf_unique',
    },
    {
      fields: ['is_active'],
      name: 'users_is_active_idx',
    },
    {
      fields: ['created_at'],
      name: 'users_created_at_idx',
    },
    {
      fields: ['email_verification_token'],
      name: 'users_email_verification_token_idx',
    },
    {
      fields: ['password_reset_token'],
      name: 'users_password_reset_token_idx',
    },
    {
      fields: ['phone_verification_token'],
      name: 'users_phone_verification_token_idx',
    },
  ],
})
export class User extends Model<UserAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @AllowNull(false)
  @Unique
  @Column({
    type: DataType.STRING(255),
    validate: {
      isEmail: true,
      len: [5, 255],
    },
  })
  email!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(255),
    validate: {
      len: [8, 255],
    },
  })
  password!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(100),
    field: 'first_name',
    validate: {
      len: [2, 100],
      notEmpty: true,
    },
  })
  firstName!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(100),
    field: 'last_name',
    validate: {
      len: [2, 100],
      notEmpty: true,
    },
  })
  lastName!: string;

  @AllowNull(true)
  @Unique
  @Column({
    type: DataType.STRING(20),
    validate: {
      is: /^[+]?[1-9][\d]{0,15}$/,
    },
  })
  phone?: string | null;

  @AllowNull(true)
  @Unique
  @Column({
    type: DataType.STRING(14),
    validate: {
      isValidCPF(value: string | null) {
        if (value === null || value === undefined) return;
        if (!isValidCPF(value)) {
          throw new Error('CPF inválido');
        }
      },
    },
  })
  cpf?: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATEONLY,
    field: 'date_of_birth',
    validate: {
      isDate: true,
      isBefore: new Date().toISOString().split('T')[0],
    },
  })
  dateOfBirth?: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'email_verified_at',
  })
  emailVerifiedAt?: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'phone_verified_at',
  })
  phoneVerifiedAt?: Date | null;

  @AllowNull(false)
  @Default(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_active',
  })
  isActive!: boolean;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'last_login_at',
  })
  lastLoginAt?: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(255),
    field: 'email_verification_token',
  })
  emailVerificationToken?: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'email_verification_expires_at',
  })
  emailVerificationExpiresAt?: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(255),
    field: 'password_reset_token',
  })
  passwordResetToken?: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'password_reset_expires_at',
  })
  passwordResetExpiresAt?: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(6),
    field: 'phone_verification_token',
    validate: {
      len: [6, 6],
      isNumeric: true,
    },
  })
  phoneVerificationToken?: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'phone_verification_expires_at',
  })
  phoneVerificationExpiresAt?: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'last_password_changed_at',
  })
  lastPasswordChangedAt?: Date | null;

  @AllowNull(false)
  @Default(0)
  @Column({
    type: DataType.INTEGER,
    field: 'failed_login_attempts',
    validate: {
      min: 0,
      max: 10,
    },
  })
  failedLoginAttempts!: number;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'locked_until',
  })
  lockedUntil?: Date | null;

  @AllowNull(true)
  @Default('UTC')
  @Column(DataType.STRING(50))
  timezone!: string;

  @AllowNull(true)
  @Default('en')
  @Column(DataType.STRING(5))
  language!: string;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(500),
    field: 'profile_image_url',
    validate: {
      isUrl: true,
    },
  })
  profileImageUrl?: string | null;

  @AllowNull(true)
  @Default({})
  @Column(DataType.JSONB)
  metadata!: Record<string, any>;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @DeletedAt
  @Column({
    type: DataType.DATE,
    field: 'deleted_at',
  })
  deletedAt?: Date | null;

  @HasMany(() => OrganizationMember)
  organizationMembers!: OrganizationMember[];

  // Data integrity hooks only
  @BeforeValidate
  static ensureMetadata(user: User): void {
    if (!user.metadata) {
      user.metadata = {};
    }
  }
}

export default User;
