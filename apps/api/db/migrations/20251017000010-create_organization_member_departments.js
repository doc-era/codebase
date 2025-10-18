'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('organization_member_departments', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        allowNull: false,
      },
      organization_member_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organization_members',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      department_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organization_departments',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addConstraint('organization_member_departments', {
      fields: ['organization_member_id', 'department_id'],
      type: 'unique',
      name: 'organization_member_departments_member_dept_unique',
    });

    await queryInterface.addIndex(
      'organization_member_departments',
      ['organization_member_id'],
      {
        name: 'organization_member_departments_member_id_idx',
      },
    );

    await queryInterface.addIndex(
      'organization_member_departments',
      ['department_id'],
      {
        name: 'organization_member_departments_dept_id_idx',
      },
    );
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('organization_member_departments');
  },
};

