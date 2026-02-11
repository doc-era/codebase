'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'customer_service_flow_financial_entries',
      {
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
        type: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        amount: {
          type: Sequelize.DECIMAL(15, 2),
          allowNull: false,
        },
        currency: {
          type: Sequelize.STRING(3),
          allowNull: false,
        },
        entry_date: {
          type: Sequelize.DATEONLY,
          allowNull: false,
        },
        description: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        reference: {
          type: Sequelize.STRING(255),
          allowNull: true,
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
      'customer_service_flow_financial_entries',
      ['customer_service_flow_id'],
      {
        name: 'csf_financial_entries_customer_service_flow_id_idx',
      },
    );

    await queryInterface.addIndex(
      'customer_service_flow_financial_entries',
      ['entry_date'],
      {
        name: 'csf_financial_entries_entry_date_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable(
      'customer_service_flow_financial_entries',
    );
  },
};
