'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('service_flow_step_documents', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      step_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'service_flow_steps',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      document_version_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'document_versions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      document_type_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'document_types',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      is_required: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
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
    });

    // Add indexes
    await queryInterface.addIndex('service_flow_step_documents', ['step_id'], {
      name: 'service_flow_step_documents_step_id_idx',
    });

    await queryInterface.addIndex('service_flow_step_documents', ['document_version_id'], {
      name: 'service_flow_step_documents_document_version_id_idx',
    });

    await queryInterface.addIndex('service_flow_step_documents', ['document_type_id'], {
      name: 'service_flow_step_documents_document_type_id_idx',
    });

    await queryInterface.addIndex('service_flow_step_documents', ['is_required'], {
      name: 'service_flow_step_documents_is_required_idx',
    });

    await queryInterface.addIndex('service_flow_step_documents', ['created_by_member_id'], {
      name: 'service_flow_step_documents_created_by_member_id_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('service_flow_step_documents');
  },
};

