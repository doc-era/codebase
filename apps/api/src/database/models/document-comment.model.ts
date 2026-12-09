import { Op } from 'sequelize';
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
  HasMany,
} from 'sequelize-typescript';
import Document from './document.model';
import DocumentVersion from './document-version.model';
import OrganizationMember from './organization-member.model';

export interface DocumentCommentAttributes {
  id: string;
  documentId: string;
  documentVersionId: string | null;
  authorMemberId: string;
  content: string;
  parentCommentId: string | null;
  isResolved: boolean;
  resolvedByMemberId: string | null;
  resolvedAt: Date | null;
  mentions: string[];
  annotation: any | null;
  commentNumber: number | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'document_comments',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['document_id'],
      name: 'document_comments_document_id_idx',
    },
    {
      fields: ['author_member_id'],
      name: 'document_comments_author_member_id_idx',
    },
    {
      fields: ['parent_comment_id'],
      name: 'document_comments_parent_comment_id_idx',
    },
    {
      fields: ['document_version_id'],
      name: 'document_comments_document_version_id_idx',
    },
    {
      fields: ['created_at'],
      name: 'document_comments_created_at_idx',
    },
    {
      fields: ['document_id', 'is_resolved'],
      name: 'document_comments_document_id_is_resolved_idx',
    },
    {
      unique: true,
      fields: ['document_id', 'comment_number'],
      name: 'document_comments_document_id_comment_number_unique',
      where: { comment_number: { [Op.ne]: null } },
    },
  ],
})
export class DocumentComment extends Model<DocumentCommentAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => Document)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_id',
  })
  documentId!: string;

  @ForeignKey(() => DocumentVersion)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'document_version_id',
  })
  documentVersionId!: string | null;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'author_member_id',
  })
  authorMemberId!: string;

  @AllowNull(false)
  @Column({ type: DataType.TEXT })
  content!: string;

  @ForeignKey(() => DocumentComment)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'parent_comment_id',
  })
  parentCommentId!: string | null;

  @AllowNull(false)
  @Default(false)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_resolved',
  })
  isResolved!: boolean;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'resolved_by_member_id',
  })
  resolvedByMemberId!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'resolved_at',
  })
  resolvedAt!: Date | null;

  @AllowNull(false)
  @Default([])
  @Column({
    type: DataType.JSONB,
  })
  mentions!: string[];

  @AllowNull(true)
  @Column({
    type: DataType.JSONB,
  })
  annotation!: any | null;

  @AllowNull(true)
  @Column({
    type: DataType.INTEGER,
    field: 'comment_number',
  })
  commentNumber!: number | null;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE })
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => Document)
  document!: Document;

  @BelongsTo(() => DocumentVersion, 'documentVersionId')
  version!: DocumentVersion;

  @BelongsTo(() => OrganizationMember, 'authorMemberId')
  author!: OrganizationMember;

  @BelongsTo(() => OrganizationMember, 'resolvedByMemberId')
  resolvedBy!: OrganizationMember;

  // Deleting a comment deletes its replies (migration: ON DELETE CASCADE).
  @HasMany(() => DocumentComment, {
    foreignKey: 'parentCommentId',
    onDelete: 'CASCADE',
  })
  replies!: DocumentComment[];

  @BelongsTo(() => DocumentComment, {
    foreignKey: 'parentCommentId',
    onDelete: 'CASCADE',
  })
  parentComment!: DocumentComment;
}

export default DocumentComment;
