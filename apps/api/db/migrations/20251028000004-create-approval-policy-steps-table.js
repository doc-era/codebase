'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('approval_policy_steps', {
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
      is_required: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      sla_hours: {
        type: Sequelize.INTEGER,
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

    // Add unique constraint on approval_policy_id and step_order
    await queryInterface.addConstraint('approval_policy_steps', {
      fields: ['approval_policy_id', 'step_order'],
      type: 'unique',
      name: 'approval_policy_steps_policy_order_unique',
    });

    // Add indexes for performance
    await queryInterface.addIndex(
      'approval_policy_steps',
      ['approval_policy_id'],
      {
        name: 'approval_policy_steps_policy_id_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('approval_policy_steps');
  },
};
