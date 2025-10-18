'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Create ENUM types
    await queryInterface.sequelize.query(`
      CREATE TYPE subscription_status AS ENUM ('trial', 'active', 'past_due', 'canceled', 'paused');
    `);

    await queryInterface.sequelize.query(`
      CREATE TYPE payment_provider AS ENUM ('pagarme');
    `);

    // Create subscriptions table
    await queryInterface.createTable('subscriptions', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true,
        references: {
          model: 'organizations',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      status: {
        type: 'subscription_status',
        allowNull: false,
      },
      payment_provider: {
        type: 'payment_provider',
        allowNull: true,
      },
      provider_subscription_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      trial_starts_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      trial_ends_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      current_period_start: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      current_period_end: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      canceled_at: {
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

    // Add indexes
    await queryInterface.addIndex('subscriptions', ['organization_id'], {
      name: 'subscriptions_organization_id_idx',
      unique: true,
    });

    await queryInterface.addIndex('subscriptions', ['status'], {
      name: 'subscriptions_status_idx',
    });

    await queryInterface.addIndex('subscriptions', ['trial_ends_at'], {
      name: 'subscriptions_trial_ends_at_idx',
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('subscriptions');
    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS subscription_status;',
    );
    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS payment_provider;',
    );
  },
};
