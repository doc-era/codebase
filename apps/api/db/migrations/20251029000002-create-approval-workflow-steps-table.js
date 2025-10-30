'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('approval_workflow_steps', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      approval_workflow_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'approval_workflows',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      approval_policy_step_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'approval_policy_steps',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      step_order: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      step_name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      approver_role_ids: {
        type: Sequelize.JSONB,
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM('pending', 'approved', 'rejected', 'skipped'),
        allowNull: false,
        defaultValue: 'pending',
      },
      is_required: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      sla_hours: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      due_at: {
        type: Sequelize.DATE,
        allowNull: true,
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

    // Add unique constraint on approval_workflow_id and step_order
    await queryInterface.addConstraint('approval_workflow_steps', {
      fields: ['approval_workflow_id', 'step_order'],
      type: 'unique',
      name: 'approval_workflow_steps_workflow_order_unique',
    });

    // Add indexes for performance
    await queryInterface.addIndex(
      'approval_workflow_steps',
      ['approval_workflow_id'],
      {
        name: 'approval_workflow_steps_workflow_id_idx',
      },
    );

    await queryInterface.addIndex('approval_workflow_steps', ['status'], {
      name: 'approval_workflow_steps_status_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('approval_workflow_steps');
  },
};
