module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Enable UUID extension if not already enabled
      await queryInterface.sequelize.query(
        'CREATE EXTENSION IF NOT EXISTS "uuid-ossp";',
        { transaction },
      );

      await queryInterface.createTable(
        'task_workers',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
            allowNull: false,
          },
          worker_name: {
            type: Sequelize.STRING(255),
            allowNull: false,
            unique: true,
            comment: 'Unique name identifier for the worker',
          },
          status: {
            type: 'worker_status_enum',
            allowNull: false,
            defaultValue: 'active',
            comment: 'Current status of the worker',
          },
          last_heartbeat: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            comment: 'Last time the worker sent a heartbeat',
          },
          current_tasks_count: {
            type: Sequelize.INTEGER,
            allowNull: false,
            defaultValue: 0,
            validate: {
              min: 0,
            },
            comment: 'Number of tasks currently being processed by this worker',
          },
          max_concurrent_tasks: {
            type: Sequelize.INTEGER,
            allowNull: false,
            defaultValue: 5,
            validate: {
              min: 1,
              max: 50,
            },
            comment:
              'Maximum number of concurrent tasks this worker can handle',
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
          comment: 'Task workers for processing scheduled tasks',
        },
      );

      // Create indexes for better performance
      await queryInterface.addIndex('task_workers', ['worker_name'], {
        unique: true,
        name: 'task_workers_worker_name_unique',
        transaction,
      });

      await queryInterface.addIndex('task_workers', ['status'], {
        name: 'task_workers_status_idx',
        transaction,
      });

      await queryInterface.addIndex('task_workers', ['last_heartbeat'], {
        name: 'task_workers_last_heartbeat_idx',
        transaction,
      });

      await queryInterface.addIndex('task_workers', ['current_tasks_count'], {
        name: 'task_workers_current_tasks_count_idx',
        transaction,
      });

      // Composite index for worker capacity checks
      await queryInterface.addIndex(
        'task_workers',
        ['status', 'current_tasks_count', 'max_concurrent_tasks'],
        {
          name: 'task_workers_capacity_idx',
          transaction,
        },
      );
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Drop indexes first
      await queryInterface.removeIndex(
        'task_workers',
        'task_workers_worker_name_unique',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'task_workers',
        'task_workers_status_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'task_workers',
        'task_workers_last_heartbeat_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'task_workers',
        'task_workers_current_tasks_count_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'task_workers',
        'task_workers_capacity_idx',
        {
          transaction,
        },
      );

      // Drop the table
      await queryInterface.dropTable('task_workers', { transaction });
    });
  },
};
