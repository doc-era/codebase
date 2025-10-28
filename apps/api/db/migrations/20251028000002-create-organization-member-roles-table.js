'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('organization_member_roles', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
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
      organization_role_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organization_roles',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      assigned_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      assigned_by_member_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organization_members',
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
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    // Add unique constraint on organization_member_id and organization_role_id
    await queryInterface.addConstraint('organization_member_roles', {
      fields: ['organization_member_id', 'organization_role_id'],
      type: 'unique',
      name: 'organization_member_roles_member_role_unique',
    });

    // Add indexes for performance
    await queryInterface.addIndex(
      'organization_member_roles',
      ['organization_role_id'],
      {
        name: 'organization_member_roles_role_id_idx',
      },
    );

    await queryInterface.addIndex(
      'organization_member_roles',
      ['assigned_by_member_id'],
      {
        name: 'organization_member_roles_assigned_by_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('organization_member_roles');
  },
};
