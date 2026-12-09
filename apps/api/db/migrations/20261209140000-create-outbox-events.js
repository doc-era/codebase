'use strict';

/**
 * Transactional outbox for RabbitMQ events. Publishers insert a row in the
 * same transaction as the business change; a relay on every API task
 * publishes unpublished rows (FOR UPDATE SKIP LOCKED) and sets published_at.
 * Published rows are deleted after a retention period.
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('outbox_events', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        allowNull: false,
      },
      exchange: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      routing_key: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      payload: {
        type: Sequelize.JSONB,
        allowNull: false,
      },
      headers: {
        type: Sequelize.JSONB,
        allowNull: true,
      },
      attempts: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      last_error: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      available_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('NOW()'),
      },
      published_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('NOW()'),
      },
    });

    // The relay's poll: due, unpublished rows, oldest first. Partial, so it
    // only holds the (small) backlog, not the published history.
    await queryInterface.addIndex(
      'outbox_events',
      ['available_at', 'created_at'],
      {
        name: 'outbox_events_unpublished_idx',
        where: { published_at: null },
      },
    );
    // Retention cleanup of published rows
    await queryInterface.addIndex('outbox_events', ['published_at'], {
      name: 'outbox_events_published_at_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('outbox_events');
  },
};
