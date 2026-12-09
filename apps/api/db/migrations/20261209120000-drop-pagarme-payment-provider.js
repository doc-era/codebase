'use strict';

/**
 * Removes 'pagarme' from the payment_provider enum. Pagar.me was never
 * integrated; the value was only a leftover.
 *
 * Postgres cannot drop an enum value, so the type is recreated: rename the
 * old type, create the new one, move every column using it, drop the old
 * one. All in one transaction.
 *
 * Refuses to run (nothing changed) if any row still uses 'pagarme': those
 * rows need a decision first, they are not silently rewritten.
 */
const TYPE = 'payment_provider';

/** Every column typed payment_provider (subscriptions and payments today). */
const columnsUsingType = (queryInterface, transaction) =>
  queryInterface.sequelize.query(
    `SELECT table_name, column_name
       FROM information_schema.columns
      WHERE table_schema = current_schema() AND udt_name = :type
      ORDER BY table_name, column_name`,
    {
      replacements: { type: TYPE },
      type: queryInterface.sequelize.QueryTypes.SELECT,
      transaction,
    },
  );

const enumValues = async (queryInterface, transaction) =>
  (
    await queryInterface.sequelize.query(
      `SELECT e.enumlabel AS value
         FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
        WHERE t.typname = :type AND t.typnamespace = current_schema()::regnamespace
        ORDER BY e.enumsortorder`,
      {
        replacements: { type: TYPE },
        type: queryInterface.sequelize.QueryTypes.SELECT,
        transaction,
      },
    )
  ).map((row) => row.value);

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const values = await enumValues(queryInterface, transaction);
      if (!values.includes('pagarme')) return;

      const columns = await columnsUsingType(queryInterface, transaction);

      const inUse = [];
      for (const { table_name, column_name } of columns) {
        const [{ count }] = await queryInterface.sequelize.query(
          `SELECT count(*)::int AS count FROM "${table_name}"
            WHERE "${column_name}" = 'pagarme'`,
          { type: queryInterface.sequelize.QueryTypes.SELECT, transaction },
        );
        if (count > 0) inUse.push(`${table_name}.${column_name}: ${count}`);
      }
      if (inUse.length > 0) {
        throw new Error(
          `Rows still use payment_provider 'pagarme' (${inUse.join(', ')}). ` +
            'Migrate or remove them before dropping the value.',
        );
      }

      const remaining = values.filter((value) => value !== 'pagarme');
      await queryInterface.sequelize.query(
        `ALTER TYPE "${TYPE}" RENAME TO "${TYPE}_old"`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `CREATE TYPE "${TYPE}" AS ENUM (${remaining
          .map((value) => `'${value}'`)
          .join(', ')})`,
        { transaction },
      );
      for (const { table_name, column_name } of columns) {
        await queryInterface.sequelize.query(
          `ALTER TABLE "${table_name}"
             ALTER COLUMN "${column_name}" TYPE "${TYPE}"
             USING "${column_name}"::text::"${TYPE}"`,
          { transaction },
        );
      }
      await queryInterface.sequelize.query(`DROP TYPE "${TYPE}_old"`, {
        transaction,
      });
    });
  },

  async down(queryInterface) {
    // Back in its original place (the type was created as ('pagarme'), then
    // 'stripe' was added). ADD VALUE cannot run inside a transaction block on
    // older Postgres versions, so no transaction here.
    await queryInterface.sequelize.query(
      `ALTER TYPE "${TYPE}" ADD VALUE IF NOT EXISTS 'pagarme' BEFORE 'stripe'`,
    );
  },
};
