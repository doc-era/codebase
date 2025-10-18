const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const now = new Date();

    // Buscar todas as organizações existentes
    const organizations = await queryInterface.sequelize.query(
      'SELECT id FROM organizations WHERE deleted_at IS NULL',
      { type: Sequelize.QueryTypes.SELECT },
    );

    if (organizations.length === 0) {
      return;
    }

    // Departamentos padrão
    const defaultDepartments = [
      'RH',
      'Financeiro',
      'Contabilidade',
      'Diretores',
    ];

    // Criar departamentos para cada organização
    const departmentsToInsert = [];
    for (const org of organizations) {
      for (const deptName of defaultDepartments) {
        departmentsToInsert.push({
          id: randomUUID(),
          organization_id: org.id,
          name: deptName,
          description: null,
          created_at: now,
          updated_at: now,
        });
      }
    }

    if (departmentsToInsert.length > 0) {
      await queryInterface.bulkInsert(
        'organization_departments',
        departmentsToInsert,
      );
    }
  },

  down: async (queryInterface) => {
    // Remove apenas os departamentos padrão
    await queryInterface.bulkDelete('organization_departments', {
      name: ['RH', 'Financeiro', 'Contabilidade', 'Diretores'],
    });
  },
};

