const { sequelize, User, Upload, Report } = require('../models');

async function initializeDatabase() {
  try {
    console.log('🔄 Connecting to database...');
    await sequelize.authenticate();
    console.log('✅ Database connection established.');

    console.log('🔄 Creating/updating tables...');
    await sequelize.sync({ force: false, alter: true });
    console.log('✅ Database tables synchronized.');

    // Create admin user if it doesn't exist
    const [adminUser, created] = await User.findOrCreate({
      where: { email: 'admin@example.com' },
      defaults: {
        username: 'admin',
        email: 'admin@example.com',
        password: 'Admin123!@#',
        role: 'admin',
        isVerified: true
      }
    });

    if (created) {
      console.log('✅ Admin user created:', adminUser.username);
    } else {
      console.log('ℹ️ Admin user already exists');
    }

    console.log('🎉 Database initialization complete!');
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
  } finally {
    await sequelize.close();
  }
}

initializeDatabase();