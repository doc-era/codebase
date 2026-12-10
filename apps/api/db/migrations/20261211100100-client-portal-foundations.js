'use strict';

const { randomUUID } = require('node:crypto');

/**
 * Client portal foundations: customer_settings.portal_enabled, customer
 * accounts and their invite/reset tokens, portal sharing columns on
 * customer_documents, and the portal permissions (granted to the default
 * permission sets, same rule as 20261208140000).
 */
const DEFAULT_SET_NAMES = ['Proprietário', 'Administrador', 'Owner', 'Admin'];
const PERMISSIONS = [
  {
    name: 'customers.portal_manage',
    description: 'Gerenciar acesso de clientes ao portal',
    action: 'portal_manage',
  },
  {
    name: 'customers.portal_share',
    description: 'Compartilhar documentos no portal do cliente',
    action: 'portal_share',
  },
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'customer_settings',
        'portal_enabled',
        { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        { transaction },
      );

      await queryInterface.createTable(
        'customer_accounts',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
          },
          organization_id: {
            type: Sequelize.UUID,
            allowNull: false,
            references: { model: 'organizations', key: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          customer_id: {
            type: Sequelize.UUID,
            allowNull: false,
            unique: true,
            references: { model: 'customers', key: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          email: { type: Sequelize.STRING(255), allowNull: false },
          password_hash: { type: Sequelize.STRING(255), allowNull: true },
          status: {
            type: Sequelize.ENUM('invited', 'active', 'disabled'),
            allowNull: false,
            defaultValue: 'invited',
          },
          representative_name: { type: Sequelize.STRING(200), allowNull: true },
          representative_cpf: { type: Sequelize.STRING(11), allowNull: true },
          invited_by_member_id: {
            type: Sequelize.UUID,
            allowNull: true,
            references: { model: 'organization_members', key: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
          },
          invited_at: { type: Sequelize.DATE, allowNull: true },
          activated_at: { type: Sequelize.DATE, allowNull: true },
          last_login_at: { type: Sequelize.DATE, allowNull: true },
          last_password_changed_at: { type: Sequelize.DATE, allowNull: true },
          failed_login_count: {
            type: Sequelize.INTEGER,
            allowNull: false,
            defaultValue: 0,
          },
          locked_until: { type: Sequelize.DATE, allowNull: true },
          created_at: { type: Sequelize.DATE, allowNull: false },
          updated_at: { type: Sequelize.DATE, allowNull: false },
        },
        { transaction },
      );
      await queryInterface.addIndex('customer_accounts', ['organization_id'], {
        name: 'customer_accounts_organization_id_idx',
        transaction,
      });

      await queryInterface.createTable(
        'customer_account_tokens',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
          },
          customer_account_id: {
            type: Sequelize.UUID,
            allowNull: false,
            references: { model: 'customer_accounts', key: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          type: {
            type: Sequelize.ENUM('invite', 'reset'),
            allowNull: false,
          },
          token_hash: {
            type: Sequelize.STRING(64),
            allowNull: false,
            unique: true,
          },
          expires_at: { type: Sequelize.DATE, allowNull: false },
          used_at: { type: Sequelize.DATE, allowNull: true },
          created_at: { type: Sequelize.DATE, allowNull: false },
        },
        { transaction },
      );
      await queryInterface.addIndex(
        'customer_account_tokens',
        ['customer_account_id'],
        { name: 'customer_account_tokens_account_id_idx', transaction },
      );

      await queryInterface.addColumn(
        'customer_documents',
        'visible_in_portal',
        { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        { transaction },
      );
      await queryInterface.addColumn(
        'customer_documents',
        'portal_version_id',
        {
          type: Sequelize.UUID,
          allowNull: true,
          references: { model: 'document_versions', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL',
        },
        { transaction },
      );
      await queryInterface.addColumn(
        'customer_documents',
        'shared_at',
        { type: Sequelize.DATE, allowNull: true },
        { transaction },
      );
      await queryInterface.addColumn(
        'customer_documents',
        'shared_by_member_id',
        {
          type: Sequelize.UUID,
          allowNull: true,
          references: { model: 'organization_members', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL',
        },
        { transaction },
      );

      const now = new Date();
      await queryInterface.bulkInsert(
        'organization_permissions',
        PERMISSIONS.map((p) => ({
          id: randomUUID(),
          name: p.name,
          description: p.description,
          resource: 'customers',
          action: p.action,
          created_at: now,
          updated_at: now,
        })),
        { transaction },
      );

      await queryInterface.sequelize.query(
        `
        INSERT INTO organization_permission_set_permissions
          (id, permission_set_id, permission_id, created_at, updated_at)
        SELECT uuid_generate_v4(), s.id, p.id, NOW(), NOW()
        FROM organization_permission_sets s
        CROSS JOIN organization_permissions p
        WHERE s.name IN (:setNames)
          AND s.deleted_at IS NULL
          AND p.name IN (:permissionNames)
          AND NOT EXISTS (
            SELECT 1
            FROM organization_permission_set_permissions sp
            WHERE sp.permission_set_id = s.id
              AND sp.permission_id = p.id
          )
        `,
        {
          replacements: {
            setNames: DEFAULT_SET_NAMES,
            permissionNames: PERMISSIONS.map((p) => p.name),
          },
          transaction,
        },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const names = PERMISSIONS.map((p) => p.name);
      await queryInterface.sequelize.query(
        `DELETE FROM organization_permission_set_permissions
         WHERE permission_id IN (
           SELECT id FROM organization_permissions WHERE name IN (:names))`,
        { replacements: { names }, transaction },
      );
      await queryInterface.sequelize.query(
        `DELETE FROM organization_permissions WHERE name IN (:names)`,
        { replacements: { names }, transaction },
      );

      for (const column of [
        'shared_by_member_id',
        'shared_at',
        'portal_version_id',
        'visible_in_portal',
      ]) {
        await queryInterface.removeColumn('customer_documents', column, {
          transaction,
        });
      }

      await queryInterface.dropTable('customer_account_tokens', {
        transaction,
      });
      await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS "enum_customer_account_tokens_type"',
        { transaction },
      );
      await queryInterface.dropTable('customer_accounts', { transaction });
      await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS "enum_customer_accounts_status"',
        { transaction },
      );

      await queryInterface.removeColumn('customer_settings', 'portal_enabled', {
        transaction,
      });
    });
  },
};
