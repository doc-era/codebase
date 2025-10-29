'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('approval_actions', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      approval_workflow_step_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'approval_workflow_steps',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      approver_member_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organization_members',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      action: {
        type: Sequelize.ENUM('approved', 'rejected'),
        allowNull: false,
      },
      comment: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      action_at: {
        type: Sequelize.DATE,
        allowNull: false,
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

    // Add unique constraint - one action per member per step
    await queryInterface.addConstraint('approval_actions', {
      fields: ['approval_workflow_step_id', 'approver_member_id'],
      type: 'unique',
      name: 'approval_actions_step_approver_unique',
    });

    // Add indexes for performance
    await queryInterface.addIndex(
      'approval_actions',
      ['approval_workflow_step_id'],
      {
        name: 'approval_actions_step_id_idx',
      },
    );

    await queryInterface.addIndex('approval_actions', ['approver_member_id'], {
      name: 'approval_actions_approver_id_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('approval_actions');
  },
};
