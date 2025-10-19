module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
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
            references: {
              model: 'scheduled_tasks',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
            comment: 'Reference to the scheduled task',
          },
          worker_id: {
            type: Sequelize.UUID,
            allowNull: false,
            references: {
              model: 'task_workers',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
            comment: 'Reference to the worker that executed the task',
          },
          status: {
            type: 'execution_log_status_enum',
            allowNull: false,
            comment: 'Status of this execution attempt',
          },
          execution_time_ms: {
            type: Sequelize.INTEGER,
            allowNull: true,
            comment: 'How long the execution took in milliseconds',
          },
          result: {
            type: Sequelize.JSONB,
            allowNull: true,
            comment: 'Result data from successful execution',
          },
          error: {
            type: Sequelize.JSONB,
            allowNull: true,
            comment: 'Error information if execution failed',
          },
          created_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
        },
        {
          transaction,
          comment: 'Execution logs for tracking task attempts and results',
        },
      );

      // Create indexes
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

      await queryInterface.addIndex(
        'task_execution_logs',
        ['execution_time_ms'],
        {
          name: 'task_execution_logs_execution_time_idx',
          transaction,
        },
      );

      await queryInterface.addIndex('task_execution_logs', ['created_at'], {
        name: 'task_execution_logs_created_at_idx',
        transaction,
      });

      // Composite indexes
      await queryInterface.addIndex(
        'task_execution_logs',
        ['task_id', 'worker_id'],
        {
          name: 'task_execution_logs_task_worker_idx',
          transaction,
        },
      );

      await queryInterface.addIndex(
        'task_execution_logs',
        ['task_id', 'status'],
        {
          name: 'task_execution_logs_task_status_idx',
          transaction,
        },
      );
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Drop indexes first
      await queryInterface.removeIndex(
        'task_execution_logs',
        'task_execution_logs_task_id_idx',
        { transaction },
      );

      await queryInterface.removeIndex(
        'task_execution_logs',
        'task_execution_logs_worker_id_idx',
        { transaction },
      );

      await queryInterface.removeIndex(
        'task_execution_logs',
        'task_execution_logs_status_idx',
        { transaction },
      );

      await queryInterface.removeIndex(
        'task_execution_logs',
        'task_execution_logs_execution_time_idx',
        { transaction },
      );

      await queryInterface.removeIndex(
        'task_execution_logs',
        'task_execution_logs_created_at_idx',
        { transaction },
      );

      await queryInterface.removeIndex(
        'task_execution_logs',
        'task_execution_logs_task_worker_idx',
        { transaction },
      );

      await queryInterface.removeIndex(
        'task_execution_logs',
        'task_execution_logs_task_status_idx',
        { transaction },
      );

      // Drop the table
      await queryInterface.dropTable('task_execution_logs', { transaction });
    });
  },
};
