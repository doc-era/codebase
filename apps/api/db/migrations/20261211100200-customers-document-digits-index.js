'use strict';

/**
 * Portal login looks a customer up by the digits of its CPF/CNPJ inside one
 * organization, whatever punctuation the firm typed. This functional index
 * serves that query (it is not declared on the model: Sequelize cannot express
 * an expression index).
 */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      `CREATE INDEX IF NOT EXISTS customers_org_document_digits_idx
         ON customers (organization_id, (regexp_replace(document, '\\D', '', 'g')))`,
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      'DROP INDEX IF EXISTS customers_org_document_digits_idx',
    );
  },
};
