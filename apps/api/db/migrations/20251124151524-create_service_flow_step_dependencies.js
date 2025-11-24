'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('service_flow_step_dependencies', {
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
      depends_on_step_id: {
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
    });

    // Add indexes
    await queryInterface.addIndex('service_flow_step_dependencies', ['step_id'], {
      name: 'service_flow_step_dependencies_step_id_idx',
    });

    await queryInterface.addIndex('service_flow_step_dependencies', ['depends_on_step_id'], {
      name: 'service_flow_step_dependencies_depends_on_step_id_idx',
    });

    // Add unique constraint to prevent duplicate dependencies
    await queryInterface.addIndex(
      'service_flow_step_dependencies',
      ['step_id', 'depends_on_step_id'],
      {
        unique: true,
        name: 'service_flow_step_dependencies_unique',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('service_flow_step_dependencies');
  },
};

