'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('document_departments', {
      document_id: {
        type: Sequelize.UUID,
        allowNull: false,
        primaryKey: true,
        references: {
          model: 'documents',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      department_id: {
        type: Sequelize.UUID,
        allowNull: false,
        primaryKey: true,
        references: {
          model: 'organization_departments',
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
    });

    // Add indexes for foreign keys
    await queryInterface.addIndex('document_departments', ['document_id'], {
      name: 'document_departments_document_id_idx',
    });

    await queryInterface.addIndex('document_departments', ['department_id'], {
      name: 'document_departments_department_id_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('document_departments');
  },
};
