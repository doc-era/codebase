'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.bulkInsert('products', [
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        name: 'Assinatura Digital',
        description:
          'Sistema completo de assinatura digital de documentos com suporte a múltiplos signatários, fluxos sequenciais e paralelos, autenticação por email e senha (com suporte futuro para certificados ICP Brasil).',
        slug: 'document-signer',
        price: 0.0,
        currency: 'BRL',
        is_available: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('products', {
      slug: 'document-signer',
    });
  },
};

