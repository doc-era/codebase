'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('customer_service_flows', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      customer_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'customers',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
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
      current_step_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'service_flow_steps',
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
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    // Add indexes
    await queryInterface.addIndex('customer_service_flows', ['customer_id'], {
      name: 'customer_service_flows_customer_id_idx',
    });

    await queryInterface.addIndex(
      'customer_service_flows',
      ['service_flow_id'],
      {
        name: 'customer_service_flows_service_flow_id_idx',
      },
    );

    await queryInterface.addIndex(
      'customer_service_flows',
      ['current_step_id'],
      {
        name: 'customer_service_flows_current_step_id_idx',
      },
    );

    await queryInterface.addIndex('customer_service_flows', ['deleted_at'], {
      name: 'customer_service_flows_deleted_at_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('customer_service_flows');
  },
};
