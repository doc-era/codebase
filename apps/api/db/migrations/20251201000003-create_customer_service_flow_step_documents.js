'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('customer_service_flow_step_documents', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      customer_service_flow_step_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'customer_service_flow_steps',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      service_flow_step_document_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'service_flow_step_documents',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      document_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'documents',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      version_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'document_versions',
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

    // Add indexes
    await queryInterface.addIndex('customer_service_flow_step_documents', ['customer_service_flow_step_id'], {
      name: 'customer_service_flow_step_documents_customer_service_flow_step_id_idx',
    });

    await queryInterface.addIndex('customer_service_flow_step_documents', ['document_id'], {
      name: 'customer_service_flow_step_documents_document_id_idx',
    });

    await queryInterface.addIndex('customer_service_flow_step_documents', ['version_id'], {
      name: 'customer_service_flow_step_documents_version_id_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('customer_service_flow_step_documents');
  },
};

