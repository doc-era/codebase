'use strict';

/**
 * Client portal phase 4: tasks with due dates, repeats and reminders.
 *
 * - customer_tasks: one row per occurrence; a repeating series shares
 *   series_id and links occurrences through next_task_id (UNIQUE, so a task
 *   can only ever roll into one next task).
 * - customer_task_reminders_sent: dedup of reminder emails (task + kind).
 * - notification type `task_completed` already exists in
 *   notification_type_enum (20251022000001), nothing to add.
 */
const STATUSES = ['open', 'done', 'cancelled'];
const RECURRENCES = ['none', 'monthly', 'quarterly', 'yearly'];
const REMINDER_KINDS = ['days_3', 'days_1', 'due_day'];
const list = (values) => values.map((v) => `'${v}'`).join(', ');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const fk = (model, onDelete, allowNull = true) => ({
        type: Sequelize.UUID,
        allowNull,
        references: { model, key: 'id' },
        onUpdate: 'CASCADE',
        onDelete,
      });
      const id = {
        type: Sequelize.UUID,
        primaryKey: true,
        allowNull: false,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
      };

      await queryInterface.createTable(
        'customer_tasks',
        {
          id,
          organization_id: fk('organizations', 'CASCADE', false),
          customer_id: fk('customers', 'CASCADE', false),
          title: { type: Sequelize.STRING(200), allowNull: false },
          description: { type: Sequelize.TEXT, allowNull: true },
          due_date: { type: Sequelize.DATEONLY, allowNull: false },
          recurrence: {
            type: Sequelize.STRING(20),
            allowNull: false,
            defaultValue: 'none',
          },
          status: {
            type: Sequelize.STRING(20),
            allowNull: false,
            defaultValue: 'open',
          },
          document_id: fk('documents', 'SET NULL'),
          // The first task's id; a new series sets it to its own id.
          series_id: { type: Sequelize.UUID, allowNull: false },
          next_task_id: fk('customer_tasks', 'SET NULL'),
          completed_at: { type: Sequelize.DATE, allowNull: true },
          // RESTRICT: nulling it on a done task would break the CHECK below.
          completed_by_member_id: fk('organization_members', 'RESTRICT'),
          // RESTRICT: nulling it would break customer_tasks_completed_by_chk.
          completed_by_customer_account_id: fk('customer_accounts', 'RESTRICT'),
          cancelled_at: { type: Sequelize.DATE, allowNull: true },
          created_by_member_id: fk('organization_members', 'RESTRICT', false),
          created_at: { type: Sequelize.DATE, allowNull: false },
          updated_at: { type: Sequelize.DATE, allowNull: false },
        },
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE customer_tasks ADD CONSTRAINT customer_tasks_status_chk CHECK (status IN (${list(STATUSES)}));`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE customer_tasks ADD CONSTRAINT customer_tasks_recurrence_chk CHECK (recurrence IN (${list(RECURRENCES)}));`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE customer_tasks ADD CONSTRAINT customer_tasks_completed_by_chk CHECK (status <> 'done' OR (completed_by_member_id IS NULL) <> (completed_by_customer_account_id IS NULL));`,
        { transaction },
      );
      await queryInterface.addIndex('customer_tasks', ['next_task_id'], {
        name: 'customer_tasks_next_task_id_uniq',
        unique: true,
        transaction,
      });
      await queryInterface.addIndex(
        'customer_tasks',
        ['organization_id', 'customer_id', 'status', 'due_date'],
        { name: 'customer_tasks_org_customer_status_due_idx', transaction },
      );
      await queryInterface.addIndex('customer_tasks', ['series_id'], {
        name: 'customer_tasks_series_id_idx',
        transaction,
      });
      await queryInterface.addIndex('customer_tasks', ['status', 'due_date'], {
        name: 'customer_tasks_status_due_idx',
        transaction,
      });

      await queryInterface.createTable(
        'customer_task_reminders_sent',
        {
          id,
          customer_task_id: fk('customer_tasks', 'CASCADE', false),
          kind: { type: Sequelize.STRING(20), allowNull: false },
          sent_at: { type: Sequelize.DATE, allowNull: false },
          created_at: { type: Sequelize.DATE, allowNull: false },
          updated_at: { type: Sequelize.DATE, allowNull: false },
        },
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE customer_task_reminders_sent ADD CONSTRAINT customer_task_reminders_sent_kind_chk CHECK (kind IN (${list(REMINDER_KINDS)}));`,
        { transaction },
      );
      await queryInterface.addIndex(
        'customer_task_reminders_sent',
        ['customer_task_id', 'kind'],
        {
          name: 'customer_task_reminders_sent_task_kind_uniq',
          unique: true,
          transaction,
        },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('customer_task_reminders_sent', {
        transaction,
      });
      await queryInterface.dropTable('customer_tasks', { transaction });
    });
    // notification_type_enum keeps 'task_completed' (it predates this
    // migration, and Postgres cannot drop an enum value anyway).
  },
};
