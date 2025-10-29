'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('approval_policy_document_types', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      approval_policy_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'approval_policies',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      document_type_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'document_types',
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

    // Add unique constraint
    await queryInterface.addConstraint('approval_policy_document_types', {
      fields: ['approval_policy_id', 'document_type_id'],
      type: 'unique',
      name: 'approval_policy_document_types_policy_type_unique',
    });

    // Add indexes
    await queryInterface.addIndex(
      'approval_policy_document_types',
      ['approval_policy_id'],
      {
        name: 'approval_policy_document_types_policy_id_idx',
      },
    );

    await queryInterface.addIndex(
      'approval_policy_document_types',
      ['document_type_id'],
      {
        name: 'approval_policy_document_types_type_id_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('approval_policy_document_types');
  },
};
