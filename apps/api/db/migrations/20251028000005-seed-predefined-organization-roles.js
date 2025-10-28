'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Note: These are system roles that will be available to all organizations
    // They need to be created per organization when organizations are created
    // This migration just documents the roles that should exist

    // Get all organizations
    const organizations = await queryInterface.sequelize.query(
      'SELECT id FROM organizations',
      { type: Sequelize.QueryTypes.SELECT },
    );

    const predefinedRoles = [
      {
        name: 'Diretor Executivo (CEO)',
        description:
          'Responsável pela direção executiva e tomada de decisões estratégicas da organização.',
      },
      {
        name: 'Diretor de RH',
        description:
          'Responsável pela gestão de recursos humanos, políticas de pessoal e desenvolvimento organizacional.',
      },
      {
        name: 'Diretor Financeiro (CFO)',
        description:
          'Responsável pela gestão financeira, planejamento fiscal e controle orçamentário.',
      },
      {
        name: 'Gerente de Pessoal',
        description:
          'Responsável pela gestão da equipe, recrutamento, seleção e administração de pessoal.',
      },
      {
        name: 'Gerente de Projetos',
        description:
          'Responsável pelo planejamento, execução e acompanhamento de projetos organizacionais.',
      },
      {
        name: 'Coordenador Administrativo',
        description:
          'Responsável pela coordenação de atividades administrativas e suporte operacional.',
      },
      {
        name: 'Analista Jurídico',
        description:
          'Responsável pela análise de documentos jurídicos, contratos e questões legais.',
      },
      {
        name: 'Analista Financeiro',
        description:
          'Responsável pela análise financeira, relatórios contábeis e controladoria.',
      },
      {
        name: 'Supervisor de Operações',
        description:
          'Responsável pela supervisão das operações diárias e processos operacionais.',
      },
      {
        name: 'Coordenador de Departamento',
        description:
          'Responsável pela coordenação das atividades e equipe de um departamento específico.',
      },
    ];

    // Create roles for each organization
    const rolesToInsert = [];
    for (const org of organizations) {
      for (const role of predefinedRoles) {
        rolesToInsert.push({
          id: Sequelize.literal('uuid_generate_v4()'),
          organization_id: org.id,
          name: role.name,
          description: role.description,
          is_system_role: true,
          is_active: true,
          created_at: new Date(),
          updated_at: new Date(),
        });
      }
    }

    if (rolesToInsert.length > 0) {
      await queryInterface.bulkInsert('organization_roles', rolesToInsert);
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('organization_roles', {
      is_system_role: true,
    });
  },
};
