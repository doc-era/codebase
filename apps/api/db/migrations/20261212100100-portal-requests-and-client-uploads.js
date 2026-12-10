'use strict';

/**
 * Client portal phase 2: document requests and client-attributed uploads.
 *
 * - documents / document_versions / document_folders get a portal-account
 *   creator column; the user creator column becomes nullable and a CHECK
 *   keeps exactly one of the two set.
 * - audit_logs.customer_account_id records portal-account actors.
 * - customer_document_requests (+ customer_document_request_files, the
 *   documents each submission created).
 * - notification type `document_request_submitted`.
 */
const CREATOR_COLUMNS = [
  // [table, user column, account column, check name]
  [
    'documents',
    'created_by_user_id',
    'created_by_customer_account_id',
    'documents_creator_one_chk',
  ],
  [
    'document_versions',
    'uploaded_by_user_id',
    'uploaded_by_customer_account_id',
    'document_versions_uploader_one_chk',
  ],
  [
    'document_folders',
    'created_by_user_id',
    'created_by_customer_account_id',
    'document_folders_creator_one_chk',
  ],
];

const REQUEST_STATUSES = ['pending', 'submitted', 'accepted', 'cancelled'];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // ADD VALUE cannot share a transaction with statements that use the value.
    await queryInterface.sequelize.query(
      `ALTER TYPE notification_type_enum ADD VALUE IF NOT EXISTS 'document_request_submitted';`,
    );

    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const [table, userColumn, accountColumn, check] of CREATOR_COLUMNS) {
        await queryInterface.addColumn(
          table,
          accountColumn,
          {
            type: Sequelize.UUID,
            allowNull: true,
            references: { model: 'customer_accounts', key: 'id' },
            onUpdate: 'CASCADE',
            // RESTRICT, not SET NULL: nulling the only creator would break
            // the exactly-one CHECK below.
            onDelete: 'RESTRICT',
          },
          { transaction },
        );
        await queryInterface.sequelize.query(
          `ALTER TABLE "${table}" ALTER COLUMN "${userColumn}" DROP NOT NULL;`,
          { transaction },
        );
        await queryInterface.sequelize.query(
          `ALTER TABLE "${table}" ADD CONSTRAINT "${check}" CHECK (("${userColumn}" IS NULL) <> ("${accountColumn}" IS NULL));`,
          { transaction },
        );
        await queryInterface.addIndex(table, [accountColumn], {
          name: `${table}_${accountColumn}_idx`,
          transaction,
        });
      }

      await queryInterface.addColumn(
        'audit_logs',
        'customer_account_id',
        {
          type: Sequelize.UUID,
          allowNull: true,
          references: { model: 'customer_accounts', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL',
        },
        { transaction },
      );
      await queryInterface.addIndex('audit_logs', ['customer_account_id'], {
        name: 'audit_logs_customer_account_id_idx',
        transaction,
      });

      const fk = (model, onDelete, allowNull = true) => ({
        type: Sequelize.UUID,
        allowNull,
        references: { model, key: 'id' },
        onUpdate: 'CASCADE',
        onDelete,
      });

      await queryInterface.createTable(
        'customer_document_requests',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
          },
          organization_id: fk('organizations', 'CASCADE', false),
          customer_id: fk('customers', 'CASCADE', false),
          title: { type: Sequelize.STRING(255), allowNull: false },
          description: { type: Sequelize.TEXT, allowNull: true },
          due_date: { type: Sequelize.DATEONLY, allowNull: true },
          status: {
            type: Sequelize.STRING(20),
            allowNull: false,
            defaultValue: 'pending',
          },
          rejection_reason: { type: Sequelize.TEXT, allowNull: true },
          target_folder_id: fk('document_folders', 'SET NULL'),
          customer_service_flow_id: fk('customer_service_flows', 'SET NULL'),
          customer_service_flow_step_id: fk(
            'customer_service_flow_steps',
            'SET NULL',
          ),
          service_flow_step_document_id: fk(
            'service_flow_step_documents',
            'SET NULL',
          ),
          created_by_member_id: fk('organization_members', 'SET NULL'),
          reviewed_by_member_id: fk('organization_members', 'SET NULL'),
          submitted_at: { type: Sequelize.DATE, allowNull: true },
          reviewed_at: { type: Sequelize.DATE, allowNull: true },
          created_at: { type: Sequelize.DATE, allowNull: false },
          updated_at: { type: Sequelize.DATE, allowNull: false },
        },
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE customer_document_requests ADD CONSTRAINT customer_document_requests_status_chk CHECK (status IN (${REQUEST_STATUSES.map((s) => `'${s}'`).join(', ')}));`,
        { transaction },
      );
      await queryInterface.addIndex(
        'customer_document_requests',
        ['organization_id', 'customer_id', 'status'],
        {
          name: 'customer_document_requests_org_customer_status_idx',
          transaction,
        },
      );
      await queryInterface.addIndex(
        'customer_document_requests',
        ['customer_id', { name: 'created_at', order: 'DESC' }],
        {
          name: 'customer_document_requests_customer_created_idx',
          transaction,
        },
      );

      await queryInterface.createTable(
        'customer_document_request_files',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
          },
          request_id: fk('customer_document_requests', 'CASCADE', false),
          document_id: fk('documents', 'CASCADE', false),
          version_id: fk('document_versions', 'CASCADE', false),
          created_at: { type: Sequelize.DATE, allowNull: false },
        },
        { transaction },
      );
      await queryInterface.addIndex(
        'customer_document_request_files',
        ['request_id'],
        { name: 'customer_document_request_files_request_id_idx', transaction },
      );
      await queryInterface.addIndex(
        'customer_document_request_files',
        ['document_id'],
        {
          name: 'customer_document_request_files_document_id_idx',
          transaction,
        },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('customer_document_request_files', {
        transaction,
      });
      await queryInterface.dropTable('customer_document_requests', {
        transaction,
      });
      await queryInterface.removeColumn('audit_logs', 'customer_account_id', {
        transaction,
      });
      // Rows created by a portal account have no user creator and cannot
      // survive NOT NULL again; they must be handled before rolling back.
      for (const [table, userColumn, accountColumn] of CREATOR_COLUMNS) {
        const [[{ count }]] = await queryInterface.sequelize.query(
          `SELECT COUNT(*)::int AS count FROM "${table}" WHERE "${accountColumn}" IS NOT NULL;`,
          { transaction },
        );
        if (count > 0) {
          throw new Error(
            `Cannot roll back: ${count} row(s) in ${table} were created by a portal account (${accountColumn}) and have no ${userColumn}. Reassign or delete them first.`,
          );
        }
      }
      for (const [table, userColumn, accountColumn, check] of [
        ...CREATOR_COLUMNS,
      ].reverse()) {
        await queryInterface.sequelize.query(
          `ALTER TABLE "${table}" DROP CONSTRAINT "${check}";`,
          { transaction },
        );
        await queryInterface.removeColumn(table, accountColumn, {
          transaction,
        });
        await queryInterface.sequelize.query(
          `ALTER TABLE "${table}" ALTER COLUMN "${userColumn}" SET NOT NULL;`,
          { transaction },
        );
      }
    });
    // notification_type_enum keeps 'document_request_submitted': Postgres
    // cannot drop an enum value.
  },
};
