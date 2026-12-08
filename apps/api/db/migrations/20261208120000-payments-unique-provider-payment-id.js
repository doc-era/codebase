/**
 * One payment row per (payment_provider, provider_payment_id).
 *
 * Stripe re-delivers webhooks and can send the same invoice event twice at
 * once; without a unique index both deliveries could insert a payment.
 *
 * Existing duplicates are removed first, keeping the most recently updated
 * row of each group (it carries the latest invoice status). Nothing else
 * references payments, so deleting the older copies is safe.
 */
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `DELETE FROM payments
          WHERE id IN (
            SELECT id FROM (
              SELECT id,
                     ROW_NUMBER() OVER (
                       PARTITION BY payment_provider, provider_payment_id
                       ORDER BY updated_at DESC, created_at DESC, id DESC
                     ) AS rn
                FROM payments
            ) ranked
            WHERE ranked.rn > 1
          )`,
        { transaction },
      );

      await queryInterface.sequelize.query(
        'DROP INDEX IF EXISTS payments_provider_payment_id_idx',
        { transaction },
      );

      await queryInterface.sequelize.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS payments_provider_payment_id_unique
           ON payments (payment_provider, provider_payment_id)`,
        { transaction },
      );
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        'DROP INDEX IF EXISTS payments_provider_payment_id_unique',
        { transaction },
      );
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS payments_provider_payment_id_idx
           ON payments (provider_payment_id)`,
        { transaction },
      );
    });
  },
};
