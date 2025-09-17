const { User, sequelize } = require('../models');

async function recreateUsers() {
  try {
    await sequelize.authenticate();
    
    const users = [
      {
        username: 'admin',
        email: 'admin@test.com',
        password: 'Admin123!',
        role: 'admin'
      },
      {
        username: 'analyst1',
        email: 'analyst1@test.com',
        password: 'Analyst123!',
        role: 'analyst'
      },
      {
        username: 'manager1',
        email: 'manager1@test.com',
        password: 'Manager123!',
        role: 'manager'
      }
    ];

    for (const userData of users) {
      const existingUser = await User.findOne({ 
        where: { username: userData.username } 
      });
      
      if (!existingUser) {
        await User.create(userData);
        console.log(` Created user: ${userData.username}`);
      } else {
        console.log(`👤 User already exists: ${userData.username}`);
      }
    }
    
    console.log('\n User recreation complete');
    
  } catch (error) {
    console.error(' Error:', error.message);
  } finally {
    await sequelize.close();
  }
}

recreateUsers();