module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Create audit_severity_enum
      await queryInterface.sequelize.query(
        `
        CREATE TYPE audit_severity_enum AS ENUM ('info', 'warning', 'critical');
        `,
        { transaction },
      );

      // Create security_alert_type_enum
      await queryInterface.sequelize.query(
        `
        CREATE TYPE security_alert_type_enum AS ENUM (
          'mass_download',
          'unusual_access',
          'failed_attempts',
          'suspicious_location',
          'privilege_escalation'
        );
        `,
        { transaction },
      );

      // Create security_alert_severity_enum
      await queryInterface.sequelize.query(
        `
        CREATE TYPE security_alert_severity_enum AS ENUM ('low', 'medium', 'high');
        `,
        { transaction },
      );
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS audit_severity_enum CASCADE;',
        { transaction },
      );
      await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS security_alert_type_enum CASCADE;',
        { transaction },
      );
      await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS security_alert_severity_enum CASCADE;',
        { transaction },
      );
    });
  },
};
