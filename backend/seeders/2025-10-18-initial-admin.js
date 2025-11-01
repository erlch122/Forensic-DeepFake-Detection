'use strict';
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

module.exports = {
  async up(queryInterface, Sequelize) {
    const existingId = await queryInterface.rawSelect(
      'Users',
      { where: { username: 'admin' } }, // <-- check by username
      ['id']
    );
    if (existingId) {
      console.log('Admin user already exists, skipping.');
      return;
    }

    const hashedPassword = await bcrypt.hash('Admin@123', 12);

    await queryInterface.bulkInsert('Users', [
      {
        id: uuidv4(),
        username: 'admin',           // ← key identifier
        email: 'admin@example.com',  // can be anything unique
        password: hashedPassword,
        role: 'admin',
        firstName: 'System',
        lastName: 'Administrator',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('Users', { username: 'admin' }, {});
  },
};


