'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('notifications', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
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
      type: {
        type: 'notification_type_enum',
        allowNull: false,
      },
      severity: {
        type: 'notification_severity_enum',
        allowNull: false,
        defaultValue: 'info',
      },
      title: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      metadata: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: null,
      },
      read_at: {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: null,
      },
      should_send_email: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      sent_at: {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: null,
      },
      sent_by_member_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'organization_members',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      is_system: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      target_member_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organization_members',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      priority: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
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

    // Add indexes for performance
    await queryInterface.addIndex('notifications', ['organization_id'], {
      name: 'notifications_organization_id_idx',
    });

    await queryInterface.addIndex('notifications', ['target_member_id'], {
      name: 'notifications_target_member_id_idx',
    });

    await queryInterface.addIndex(
      'notifications',
      ['target_member_id', 'read_at'],
      {
        name: 'notifications_target_member_id_read_at_idx',
      },
    );

    await queryInterface.addIndex(
      'notifications',
      ['organization_id', 'created_at'],
      {
        name: 'notifications_organization_id_created_at_idx',
      },
    );

    await queryInterface.addIndex('notifications', ['created_at'], {
      name: 'notifications_created_at_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('notifications');
  },
};
