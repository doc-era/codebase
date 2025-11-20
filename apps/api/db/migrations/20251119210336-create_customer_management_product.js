const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const now = new Date();
    const productId = randomUUID();

    await queryInterface.bulkInsert('products', [
      {
        id: productId,
        name: 'Gestão de Clientes',
        description:
          'Sistema completo de gestão de clientes com campos dinâmicos e integração com documentos',
        slug: 'customer-management',
        price: 30.0,
        currency: 'BRL',
        is_available: true,
        created_at: now,
        updated_at: now,
      },
    ]);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.bulkDelete('products', {
      slug: 'customer-management',
    });
  },
};
