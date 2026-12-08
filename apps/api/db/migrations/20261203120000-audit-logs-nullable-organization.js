/**
 * Audit logs can now record events that belong to no organization: sign-ins,
 * password changes, account settings and the admin back office.
 *
 * Plain SQL on purpose: queryInterface.changeColumn with `references` does not
 * drop NOT NULL on Postgres.
 */
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.query(
      'ALTER TABLE audit_logs ALTER COLUMN organization_id DROP NOT NULL',
    );
    await queryInterface.sequelize.query(
      'CREATE INDEX IF NOT EXISTS audit_logs_user_created_idx ON audit_logs (user_id, created_at)',
    );
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.query('DROP INDEX IF EXISTS audit_logs_user_created_idx');
    await queryInterface.sequelize.query('DELETE FROM audit_logs WHERE organization_id IS NULL');
    await queryInterface.sequelize.query(
      'ALTER TABLE audit_logs ALTER COLUMN organization_id SET NOT NULL',
    );
  },
};
