/**
 * The permission-set join tables had no uniqueness on their pair of foreign
 * keys, although the models (belongsToMany through tables) declare it. A
 * member could hold the same permission set twice, and a set could list the
 * same permission twice. Duplicate rows carry no extra meaning, so they are
 * removed (keeping the oldest) before the unique indexes are created.
 *
 * Both tables are small (a handful of rows per member / permission set), so a
 * plain CREATE INDEX inside the transaction only locks them briefly.
 */
const LINKS = [
  {
    table: 'organization_member_permission_sets',
    index: 'org_member_perm_sets_member_set_unique',
    columns: ['member_id', 'permission_set_id'],
  },
  {
    table: 'organization_permission_set_permissions',
    index: 'org_perm_set_perms_set_permission_unique',
    columns: ['permission_set_id', 'permission_id'],
  },
];

module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const { table, index, columns } of LINKS) {
        const same = columns.map((c) => `a.${c} = b.${c}`).join(' AND ');
        await queryInterface.sequelize.query(
          `DELETE FROM ${table} a
             USING ${table} b
            WHERE ${same}
              AND (a.created_at, a.id) > (b.created_at, b.id)`,
          { transaction },
        );
        await queryInterface.sequelize.query(
          `CREATE UNIQUE INDEX ${index} ON ${table} (${columns.join(', ')})`,
          { transaction },
        );
      }
    });
  },

  down: async (queryInterface) => {
    for (const { index } of LINKS) {
      await queryInterface.sequelize.query(`DROP INDEX IF EXISTS ${index}`);
    }
  },
};
