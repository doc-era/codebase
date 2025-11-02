import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  AllowNull,
  CreatedAt,
  UpdatedAt,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import User from './user.model';

export enum CertificateType {
  A1 = 'A1',
  A3 = 'A3',
  UNKNOWN = 'UNKNOWN',
}

export interface UserCertificateAttributes {
  id: string;
  userId: string;
  certificateData: string;
  certificatePassword: string;
  certificateName: string;
  certificateType: CertificateType;
  subjectName: string;
  issuerName: string;
  validFrom: Date;
  validUntil: Date;
  isValid: boolean;
  serialNumber: string;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'user_certificates',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['user_id'],
      name: 'user_certificates_user_id_idx',
    },
    {
      fields: ['is_valid'],
      name: 'user_certificates_is_valid_idx',
    },
    {
      fields: ['valid_until'],
      name: 'user_certificates_valid_until_idx',
    },
  ],
})
export class UserCertificate extends Model<UserCertificateAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'user_id',
  })
  userId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.TEXT,
    field: 'certificate_data',
    comment: 'Encrypted P12/PFX certificate in base64',
  })
  certificateData!: string;

  @AllowNull(false)
  @Column({
    type: DataType.TEXT,
    field: 'certificate_password',
    comment: 'Encrypted certificate password',
  })
  certificatePassword!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(255),
    field: 'certificate_name',
    validate: {
      len: [1, 255],
      notEmpty: true,
    },
  })
  certificateName!: string;

  @AllowNull(false)
  @Default(CertificateType.UNKNOWN)
  @Column({
    type: DataType.ENUM(...Object.values(CertificateType)),
    field: 'certificate_type',
  })
  certificateType!: CertificateType;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(500),
    field: 'subject_name',
  })
  subjectName!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(500),
    field: 'issuer_name',
  })
  issuerName!: string;

  @AllowNull(false)
  @Column({
    type: DataType.DATE,
    field: 'valid_from',
  })
  validFrom!: Date;

  @AllowNull(false)
  @Column({
    type: DataType.DATE,
    field: 'valid_until',
  })
  validUntil!: Date;

  @AllowNull(false)
  @Default(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_valid',
  })
  isValid!: boolean;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(100),
    field: 'serial_number',
  })
  serialNumber!: string;

  @AllowNull(false)
  @Default({})
  @Column({
    type: DataType.JSONB,
    comment: 'Additional certificate metadata (e-CPF, e-CNPJ, etc)',
  })
  metadata!: Record<string, any>;

  @CreatedAt
  @Column({
    type: DataType.DATE,
    field: 'created_at',
  })
  createdAt!: Date;

  @UpdatedAt
  @Column({
    type: DataType.DATE,
    field: 'updated_at',
  })
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => User)
  user!: User;
}

export default UserCertificate;

