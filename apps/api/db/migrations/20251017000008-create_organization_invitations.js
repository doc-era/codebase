'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('organization_invitations', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        allowNull: false,
      },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organizations',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      email: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      invited_by: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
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
      token: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true,
      },
      status: {
        type: Sequelize.ENUM('pending', 'accepted', 'cancelled'),
        allowNull: false,
        defaultValue: 'pending',
      },
      accepted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      cancelled_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      cancelled_by: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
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

    await queryInterface.addIndex('organization_invitations', ['email'], {
      name: 'organization_invitations_email_idx',
    });

    await queryInterface.addIndex(
      'organization_invitations',
      ['organization_id'],
      {
        name: 'organization_invitations_organization_id_idx',
      },
    );

    await queryInterface.addIndex('organization_invitations', ['status'], {
      name: 'organization_invitations_status_idx',
    });

    await queryInterface.addIndex('organization_invitations', ['token'], {
      name: 'organization_invitations_token_idx',
      unique: true,
    });

    await queryInterface.addIndex(
      'organization_invitations',
      ['organization_id', 'email', 'status'],
      {
        name: 'organization_invitations_org_email_status_idx',
      },
    );
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('organization_invitations');
  },
};
