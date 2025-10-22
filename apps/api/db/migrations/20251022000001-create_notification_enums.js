module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Create notification_type_enum
      await queryInterface.sequelize.query(
        `CREATE TYPE notification_type_enum AS ENUM (
          'document_uploaded',
          'document_updated',
          'document_deleted',
          'document_shared',
          'document_date_reminder',
          'task_assigned',
          'task_completed',
          'organization_invitation',
          'payment_due',
          'subscription_expiring',
          'system_announcement'
        );`,
        { transaction },
      );

      // Create notification_severity_enum
      await queryInterface.sequelize.query(
        `CREATE TYPE notification_severity_enum AS ENUM (
          'info',
          'success',
          'warning',
          'error'
        );`,
        { transaction },
      );
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Drop enums in reverse order
      await queryInterface.sequelize.query(
        `DROP TYPE IF EXISTS notification_severity_enum;`,
        { transaction },
      );

      await queryInterface.sequelize.query(
        `DROP TYPE IF EXISTS notification_type_enum;`,
        { transaction },
      );
    });
  },
};
