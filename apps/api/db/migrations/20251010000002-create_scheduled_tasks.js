module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Enable UUID extension if not already enabled
      await queryInterface.sequelize.query(
        'CREATE EXTENSION IF NOT EXISTS "uuid-ossp";',
        { transaction },
      );

      await queryInterface.createTable(
        'scheduled_tasks',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
            allowNull: false,
          },
          task_type: {
            type: 'task_type_enum',
            allowNull: false,
            comment: 'Type of task to be executed',
          },
          status: {
            type: 'task_status_enum',
            allowNull: false,
            defaultValue: 'pending',
            comment: 'Current status of the task',
          },
          priority: {
            type: Sequelize.INTEGER,
            allowNull: false,
            defaultValue: 5,
            validate: {
              min: 1,
              max: 10,
            },
            comment: 'Task priority (1=highest, 10=lowest)',
          },
          scheduled_at: {
            type: Sequelize.DATE,
            allowNull: false,
            comment: 'When the task should be executed',
          },
          payload: {
            type: Sequelize.JSONB,
            allowNull: false,
            defaultValue: {},
            comment: 'Task-specific data and configuration',
          },
          retry_count: {
            type: Sequelize.INTEGER,
            allowNull: false,
            defaultValue: 0,
            validate: {
              min: 0,
            },
            comment: 'Number of times this task has been retried',
          },
          max_retries: {
            type: Sequelize.INTEGER,
            allowNull: false,
            defaultValue: 3,
            validate: {
              min: 0,
              max: 10,
            },
            comment: 'Maximum number of retry attempts',
          },
          worker_id: {
            type: Sequelize.UUID,
            allowNull: true,
            comment: 'ID of the worker currently processing this task',
          },
          started_at: {
            type: Sequelize.DATE,
            allowNull: true,
            comment: 'When the task execution started',
          },
          completed_at: {
            type: Sequelize.DATE,
            allowNull: true,
            comment: 'When the task execution completed',
          },
          error_message: {
            type: Sequelize.TEXT,
            allowNull: true,
            comment: 'Error message if task failed',
          },
          created_by: {
            type: Sequelize.UUID,
            allowNull: false,
            comment: 'ID of the user who created this task',
          },
          created_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
          updated_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
        },
        {
          transaction,
          comment: 'Scheduled tasks for the task scheduling system',
        },
      );

      // Create indexes for better performance
      await queryInterface.addIndex('scheduled_tasks', ['status'], {
        name: 'scheduled_tasks_status_idx',
        transaction,
      });

      await queryInterface.addIndex('scheduled_tasks', ['task_type'], {
        name: 'scheduled_tasks_task_type_idx',
        transaction,
      });

      await queryInterface.addIndex('scheduled_tasks', ['scheduled_at'], {
        name: 'scheduled_tasks_scheduled_at_idx',
        transaction,
      });

      await queryInterface.addIndex('scheduled_tasks', ['priority'], {
        name: 'scheduled_tasks_priority_idx',
        transaction,
      });

      await queryInterface.addIndex('scheduled_tasks', ['worker_id'], {
        name: 'scheduled_tasks_worker_id_idx',
        transaction,
      });

      await queryInterface.addIndex('scheduled_tasks', ['created_by'], {
        name: 'scheduled_tasks_created_by_idx',
        transaction,
      });

      await queryInterface.addIndex('scheduled_tasks', ['created_at'], {
        name: 'scheduled_tasks_created_at_idx',
        transaction,
      });

      // Composite index for task claiming (status + scheduled_at + priority)
      await queryInterface.addIndex(
        'scheduled_tasks',
        ['status', 'scheduled_at', 'priority'],
        {
          name: 'scheduled_tasks_claiming_idx',
          transaction,
        },
      );

      // Composite index for worker tasks (worker_id + status)
      await queryInterface.addIndex(
        'scheduled_tasks',
        ['worker_id', 'status'],
        {
          name: 'scheduled_tasks_worker_status_idx',
          transaction,
        },
      );
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Drop indexes first
      await queryInterface.removeIndex(
        'scheduled_tasks',
        'scheduled_tasks_status_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'scheduled_tasks',
        'scheduled_tasks_task_type_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'scheduled_tasks',
        'scheduled_tasks_scheduled_at_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'scheduled_tasks',
        'scheduled_tasks_priority_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'scheduled_tasks',
        'scheduled_tasks_worker_id_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'scheduled_tasks',
        'scheduled_tasks_created_by_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'scheduled_tasks',
        'scheduled_tasks_created_at_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'scheduled_tasks',
        'scheduled_tasks_claiming_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'scheduled_tasks',
        'scheduled_tasks_worker_status_idx',
        {
          transaction,
        },
      );

      // Drop the table
      await queryInterface.dropTable('scheduled_tasks', { transaction });
    });
  },
};
