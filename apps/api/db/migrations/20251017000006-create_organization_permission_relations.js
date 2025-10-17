'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // organization_member_permission_sets
    await queryInterface.createTable('organization_member_permission_sets', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        allowNull: false,
      },
      member_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organization_members',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      permission_set_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organization_permission_sets',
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

    await queryInterface.addIndex(
      'organization_member_permission_sets',
      ['member_id'],
      {
        name: 'org_member_perm_sets_member_id_idx',
      },
    );

    await queryInterface.addIndex(
      'organization_member_permission_sets',
      ['permission_set_id'],
      {
        name: 'org_member_perm_sets_perm_set_id_idx',
      },
    );

    // organization_permission_set_permissions
    await queryInterface.createTable(
      'organization_permission_set_permissions',
      {
        id: {
          type: Sequelize.UUID,
          primaryKey: true,
          defaultValue: Sequelize.literal('uuid_generate_v4()'),
          allowNull: false,
        },
        permission_set_id: {
          type: Sequelize.UUID,
          allowNull: false,
          references: {
            model: 'organization_permission_sets',
            key: 'id',
          },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        permission_id: {
          type: Sequelize.UUID,
          allowNull: false,
          references: {
            model: 'organization_permissions',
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
      },
    );

    await queryInterface.addIndex(
      'organization_permission_set_permissions',
      ['permission_set_id'],
      {
        name: 'org_perm_set_perms_perm_set_id_idx',
      },
    );

    await queryInterface.addIndex(
      'organization_permission_set_permissions',
      ['permission_id'],
      {
        name: 'org_perm_set_perms_perm_id_idx',
      },
    );
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('organization_permission_set_permissions');
    await queryInterface.dropTable('organization_member_permission_sets');
  },
};

