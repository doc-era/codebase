'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('customer_service_flow_steps', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      customer_service_flow_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'customer_service_flows',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      service_flow_step_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'service_flow_steps',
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
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    // Add indexes
    await queryInterface.addIndex('customer_service_flow_steps', ['customer_service_flow_id'], {
      name: 'customer_service_flow_steps_customer_service_flow_id_idx',
    });

    await queryInterface.addIndex('customer_service_flow_steps', ['service_flow_step_id'], {
      name: 'customer_service_flow_steps_service_flow_step_id_idx',
    });

    // Add unique constraint
    await queryInterface.addIndex(
      'customer_service_flow_steps',
      ['customer_service_flow_id', 'service_flow_step_id'],
      {
        unique: true,
        name: 'customer_service_flow_steps_unique',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('customer_service_flow_steps');
  },
};

