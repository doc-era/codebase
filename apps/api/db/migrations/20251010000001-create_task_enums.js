module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Create task_type_enum
      await queryInterface.sequelize.query(
        `CREATE TYPE task_type_enum AS ENUM (
          'social_media_post',
          'email_campaign', 
          'data_export',
          'system_cleanup'
        );`,
        { transaction },
      );

      // Create task_status_enum
      await queryInterface.sequelize.query(
        `CREATE TYPE task_status_enum AS ENUM (
          'pending',
          'processing',
          'completed',
          'failed',
          'cancelled'
        );`,
        { transaction },
      );

      // Create worker_status_enum
      await queryInterface.sequelize.query(
        `CREATE TYPE worker_status_enum AS ENUM (
          'active',
          'inactive',
          'error'
        );`,
        { transaction },
      );

      // Create execution_log_status_enum
      await queryInterface.sequelize.query(
        `CREATE TYPE execution_log_status_enum AS ENUM (
          'started',
          'completed',
          'failed'
        );`,
        { transaction },
      );
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Drop enums in reverse order
      await queryInterface.sequelize.query(
        `DROP TYPE IF EXISTS execution_log_status_enum;`,
        { transaction },
      );

      await queryInterface.sequelize.query(
        `DROP TYPE IF EXISTS worker_status_enum;`,
        { transaction },
      );

      await queryInterface.sequelize.query(
        `DROP TYPE IF EXISTS task_status_enum;`,
        { transaction },
      );

      await queryInterface.sequelize.query(
        `DROP TYPE IF EXISTS task_type_enum;`,
        { transaction },
      );
    });
  },
};
