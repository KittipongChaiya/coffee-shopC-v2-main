const { testConnection, initializeDatabase } = require('../config/database');
require('dotenv').config();

async function migrate() {
  console.log('🚀 Starting database migration...');
  
  try {
    // Test connection first
    const isConnected = await testConnection();
    if (!isConnected) {
      console.error('❌ Database connection failed. Please check your configuration.');
      process.exit(1);
    }

    // Initialize database tables
    await initializeDatabase();
    
    console.log('✅ Database migration completed successfully!');
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  }
}

// Run migration if this file is executed directly
if (require.main === module) {
  migrate();
}

module.exports = migrate;
