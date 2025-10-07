module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Enable UUID extension if not already enabled
      await queryInterface.sequelize.query(
        'CREATE EXTENSION IF NOT EXISTS "uuid-ossp";',
        { transaction },
      );

      await queryInterface.createTable(
        'task_execution_logs',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
            allowNull: false,
          },
          task_id: {
            type: Sequelize.UUID,
            allowNull: false,
            comment: 'ID of the scheduled task',
          },
          worker_id: {
            type: Sequelize.UUID,
            allowNull: false,
            comment: 'ID of the worker that processed the task',
          },
          status: {
            type: 'execution_log_status_enum',
            allowNull: false,
            comment: 'Status of the task execution',
          },
          execution_time_ms: {
            type: Sequelize.INTEGER,
            allowNull: false,
            defaultValue: 0,
            validate: {
              min: 0,
            },
            comment: 'Time taken to execute the task in milliseconds',
          },
          result: {
            type: Sequelize.JSONB,
            allowNull: true,
            comment: 'Task execution result data',
          },
          error: {
            type: Sequelize.JSONB,
            allowNull: true,
            comment: 'Detailed error information if task failed',
          },
          created_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
        },
        {
          transaction,
          comment: 'Execution logs for scheduled tasks',
        },
      );

      // Create indexes for better performance
      await queryInterface.addIndex('task_execution_logs', ['task_id'], {
        name: 'task_execution_logs_task_id_idx',
        transaction,
      });

      await queryInterface.addIndex('task_execution_logs', ['worker_id'], {
        name: 'task_execution_logs_worker_id_idx',
        transaction,
      });

      await queryInterface.addIndex('task_execution_logs', ['status'], {
        name: 'task_execution_logs_status_idx',
        transaction,
      });

      await queryInterface.addIndex('task_execution_logs', ['created_at'], {
        name: 'task_execution_logs_created_at_idx',
        transaction,
      });

      // Composite index for task logs (task_id + created_at)
      await queryInterface.addIndex(
        'task_execution_logs',
        ['task_id', 'created_at'],
        {
          name: 'task_execution_logs_task_created_idx',
          transaction,
        },
      );

      // Composite index for worker logs (worker_id + created_at)
      await queryInterface.addIndex(
        'task_execution_logs',
        ['worker_id', 'created_at'],
        {
          name: 'task_execution_logs_worker_created_idx',
          transaction,
        },
      );

      // Add foreign key constraints
      await queryInterface.addConstraint('task_execution_logs', {
        fields: ['task_id'],
        type: 'foreign key',
        name: 'task_execution_logs_task_id_fk',
        references: {
          table: 'scheduled_tasks',
          field: 'id',
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
        transaction,
      });

      await queryInterface.addConstraint('task_execution_logs', {
        fields: ['worker_id'],
        type: 'foreign key',
        name: 'task_execution_logs_worker_id_fk',
        references: {
          table: 'task_workers',
          field: 'id',
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
        transaction,
      });
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Drop foreign key constraints first
      await queryInterface.removeConstraint(
        'task_execution_logs',
        'task_execution_logs_task_id_fk',
        {
          transaction,
        },
      );
      await queryInterface.removeConstraint(
        'task_execution_logs',
        'task_execution_logs_worker_id_fk',
        {
          transaction,
        },
      );

      // Drop indexes
      await queryInterface.removeIndex(
        'task_execution_logs',
        'task_execution_logs_task_id_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'task_execution_logs',
        'task_execution_logs_worker_id_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'task_execution_logs',
        'task_execution_logs_status_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'task_execution_logs',
        'task_execution_logs_created_at_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'task_execution_logs',
        'task_execution_logs_task_created_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'task_execution_logs',
        'task_execution_logs_worker_created_idx',
        {
          transaction,
        },
      );

      // Drop the table
      await queryInterface.dropTable('task_execution_logs', { transaction });
    });
  },
};
