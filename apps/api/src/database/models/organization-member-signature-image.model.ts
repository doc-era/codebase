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
import OrganizationMember from './organization-member.model';
import SignatureImage from './signature-image.model';

export interface OrganizationMemberSignatureImageAttributes {
  id: string;
  organizationMemberId: string;
  signatureImageId: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'organization_members_signature_images',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['organization_member_id', 'signature_image_id'],
      name: 'org_members_sig_images_unique',
    },
    {
      fields: ['organization_member_id'],
      name: 'org_members_sig_images_member_id_idx',
    },
    {
      fields: ['signature_image_id'],
      name: 'org_members_sig_images_sig_id_idx',
    },
    {
      fields: ['is_active'],
      name: 'org_members_sig_images_is_active_idx',
    },
  ],
})
export class OrganizationMemberSignatureImage extends Model<OrganizationMemberSignatureImageAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'organization_member_id',
  })
  organizationMemberId!: string;

  @ForeignKey(() => SignatureImage)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'signature_image_id',
  })
  signatureImageId!: string;

  @AllowNull(false)
  @Default(false)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_active',
  })
  isActive!: boolean;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @BelongsTo(() => OrganizationMember)
  organizationMember!: OrganizationMember;

  @BelongsTo(() => SignatureImage)
  signatureImage!: SignatureImage;
}

export default OrganizationMemberSignatureImage;

