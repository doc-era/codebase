'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('service_flow_steps', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      service_flow_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'service_flows',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      lexorank: {
        type: Sequelize.STRING(50),
        allowNull: false,
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      created_by_member_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organization_members',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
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
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    // Add indexes
    await queryInterface.addIndex('service_flow_steps', ['service_flow_id'], {
      name: 'service_flow_steps_service_flow_id_idx',
    });

    await queryInterface.addIndex('service_flow_steps', ['lexorank'], {
      name: 'service_flow_steps_lexorank_idx',
    });

    await queryInterface.addIndex('service_flow_steps', ['is_active'], {
      name: 'service_flow_steps_is_active_idx',
    });

    await queryInterface.addIndex('service_flow_steps', ['deleted_at'], {
      name: 'service_flow_steps_deleted_at_idx',
    });

    await queryInterface.addIndex('service_flow_steps', ['created_by_member_id'], {
      name: 'service_flow_steps_created_by_member_id_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('service_flow_steps');
  },
};

