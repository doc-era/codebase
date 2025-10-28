'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.bulkInsert('products', [
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        name: 'Workflows de Aprovação',
        description:
          'Sistema configurável de fluxos de aprovação para documentos com políticas baseadas em cargos organizacionais. Permite criar workflows sequenciais com aprovadores, prazos (SLA), delegação e histórico completo.',
        slug: 'document-workflows',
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
      slug: 'document-workflows',
    });
  },
};
