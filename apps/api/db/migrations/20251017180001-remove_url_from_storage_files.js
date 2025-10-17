module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.removeColumn('storage_files', 'url');
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.addColumn('storage_files', 'url', {
      type: Sequelize.STRING(1000),
      allowNull: false,
      defaultValue: '',
    });
  },
};
