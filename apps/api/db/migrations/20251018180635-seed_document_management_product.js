const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const now = new Date();
    const productId = randomUUID();

    await queryInterface.bulkInsert('products', [
      {
        id: productId,
        name: 'Gestão de documentos',
        description: 'Acesso completo ao sistema de gestão de documentos',
        slug: 'gestao-de-documentos',
        price: 50.0,
        currency: 'BRL',
        is_available: true,
        created_at: now,
        updated_at: now,
      },
    ]);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.bulkDelete('products', {
      slug: 'gestao-de-documentos',
    });
  },
};
