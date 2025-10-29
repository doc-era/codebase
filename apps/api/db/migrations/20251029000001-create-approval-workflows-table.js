'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('approval_workflows', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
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
      approval_policy_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'approval_policies',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      status: {
        type: Sequelize.ENUM(
          'pending',
          'in_progress',
          'approved',
          'rejected',
          'cancelled',
        ),
        allowNull: false,
      },
      current_step_order: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      initiated_by_member_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organization_members',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      completed_at: {
        type: Sequelize.DATE,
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
    });

    // Add indexes for performance
    await queryInterface.addIndex('approval_workflows', ['document_id'], {
      name: 'approval_workflows_document_id_idx',
    });

    await queryInterface.addIndex(
      'approval_workflows',
      ['approval_policy_id'],
      {
        name: 'approval_workflows_policy_id_idx',
      },
    );

    await queryInterface.addIndex('approval_workflows', ['status'], {
      name: 'approval_workflows_status_idx',
    });

    await queryInterface.addIndex(
      'approval_workflows',
      ['initiated_by_member_id'],
      {
        name: 'approval_workflows_initiated_by_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('approval_workflows');
  },
};
