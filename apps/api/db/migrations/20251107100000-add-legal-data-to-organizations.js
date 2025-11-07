'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('organizations', 'legal_name', {
      type: Sequelize.STRING(200),
      allowNull: true,
    });

    await queryInterface.addColumn('organizations', 'document', {
      type: Sequelize.STRING(20),
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('organizations', 'document');
    await queryInterface.removeColumn('organizations', 'legal_name');
  },
};
