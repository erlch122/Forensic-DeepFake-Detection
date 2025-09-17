const { Sequelize, DataTypes } = require('sequelize');
require('dotenv').config();

// Get database argument from command line
const dbType = process.argv[2]; // 'dev' or 'test'

async function checkUsers(databaseType = 'dev') {
  let sequelize;
  
  try {
    // Choose database based on argument
    const databaseUrl = databaseType === 'test' 
      ? process.env.TEST_DATABASE_URL 
      : process.env.DATABASE_URL;
    
    console.log(` Checking ${databaseType.toUpperCase()} database...`);
    console.log(` Database URL: ${databaseUrl?.replace(/:[^:]*@/, ':****@')}`); // Hide password
    
    // Create sequelize connection
    sequelize = new Sequelize(databaseUrl, {
      dialect: 'postgres',
      logging: false // Disable SQL logging for cleaner output
    });
    
    // Import User model
    const User = require('../models/User')(sequelize, DataTypes);
    
    await sequelize.authenticate();
    console.log(' Database connection successful');
    
    const users = await User.findAll({
      attributes: ['id', 'username', 'email', 'role', 'isActive', 'createdAt']
    });
    
    console.log(`\n📋 Current Users in ${databaseType.toUpperCase()} database:`);
    
    if (users.length === 0) {
      console.log(' No users found');
    } else {
      console.table(users.map(u => ({
        username: u.username,
        email: u.email,
        role: u.role,
        active: u.isActive,
        created: u.createdAt.toISOString().split('T')[0]
      })));
    }
    
    console.log(`\n Total users: ${users.length}`);
    
  } catch (error) {
    console.error(' Database error:', error.message);
  } finally {
    if (sequelize) {
      await sequelize.close();
    }
  }
}

// Usage: node debug-users-both.js [dev|test]
const dbArg = dbType || 'dev';
checkUsers(dbArg);