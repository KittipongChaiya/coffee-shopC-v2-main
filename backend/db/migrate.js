/**
 * Database Migration Script
 * Coffee Shop Management System
 * 
 * This script handles database migrations for the coffee shop system
 */

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// Database configuration
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'coffee_shop_db',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
});

// Migration tracking table
const MIGRATIONS_TABLE = `
  CREATE TABLE IF NOT EXISTS migrations (
    id SERIAL PRIMARY KEY,
    filename VARCHAR(255) UNIQUE NOT NULL,
    executed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    checksum VARCHAR(64) NOT NULL
  );
`;

/**
 * Calculate file checksum for migration integrity
 */
function calculateChecksum(content) {
  const crypto = require('crypto');
  return crypto.createHash('sha256').update(content).digest('hex');
}

/**
 * Get list of migration files
 */
function getMigrationFiles() {
  const migrationDir = __dirname;
  const files = fs.readdirSync(migrationDir)
    .filter(file => file.endsWith('.sql') && file.match(/^\d{3}_/))
    .sort();
  
  return files.map(file => ({
    filename: file,
    path: path.join(migrationDir, file),
    content: fs.readFileSync(path.join(migrationDir, file), 'utf8')
  }));
}

/**
 * Check if migration has been executed
 */
async function isMigrationExecuted(client, filename, checksum) {
  const result = await client.query(
    'SELECT checksum FROM migrations WHERE filename = $1',
    [filename]
  );
  
  if (result.rows.length === 0) {
    return false;
  }
  
  // Check if checksum matches (migration file hasn't changed)
  return result.rows[0].checksum === checksum;
}

/**
 * Record migration execution
 */
async function recordMigration(client, filename, checksum) {
  await client.query(
    'INSERT INTO migrations (filename, checksum) VALUES ($1, $2) ON CONFLICT (filename) DO UPDATE SET checksum = $2, executed_at = CURRENT_TIMESTAMP',
    [filename, checksum]
  );
}

/**
 * Execute a single migration
 */
async function executeMigration(client, migration) {
  const { filename, content } = migration;
  const checksum = calculateChecksum(content);
  
  console.log(`Checking migration: ${filename}`);
  
  if (await isMigrationExecuted(client, filename, checksum)) {
    console.log(`✓ Migration ${filename} already executed`);
    return;
  }
  
  console.log(`→ Executing migration: ${filename}`);
  
  try {
    // Execute the migration
    await client.query(content);
    
    // Record successful execution
    await recordMigration(client, filename, checksum);
    
    console.log(`✓ Migration ${filename} executed successfully`);
  } catch (error) {
    console.error(`✗ Migration ${filename} failed:`, error.message);
    throw error;
  }
}

/**
 * Run all pending migrations
 */
async function runMigrations() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Starting database migrations...');
    
    // Create migrations tracking table
    await client.query(MIGRATIONS_TABLE);
    
    // Get all migration files
    const migrations = getMigrationFiles();
    
    if (migrations.length === 0) {
      console.log('📝 No migration files found');
      return;
    }
    
    console.log(`📋 Found ${migrations.length} migration file(s)`);
    
    // Execute migrations in transaction
    await client.query('BEGIN');
    
    for (const migration of migrations) {
      await executeMigration(client, migration);
    }
    
    await client.query('COMMIT');
    
    console.log('✅ All migrations completed successfully');
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed, rolling back:', error.message);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Check migration status
 */
async function checkMigrationStatus() {
  const client = await pool.connect();
  
  try {
    // Ensure migrations table exists
    await client.query(MIGRATIONS_TABLE);
    
    const migrations = getMigrationFiles();
    const executedResult = await client.query('SELECT filename, executed_at FROM migrations ORDER BY executed_at');
    const executedMigrations = new Set(executedResult.rows.map(row => row.filename));
    
    console.log('\n📊 Migration Status:');
    console.log('==================');
    
    if (migrations.length === 0) {
      console.log('No migration files found');
      return;
    }
    
    migrations.forEach(migration => {
      const status = executedMigrations.has(migration.filename) ? '✓ Executed' : '⏳ Pending';
      console.log(`${status} - ${migration.filename}`);
    });
    
    const pendingCount = migrations.length - executedMigrations.size;
    console.log(`\nTotal: ${migrations.length} migrations, ${pendingCount} pending`);
    
    if (executedResult.rows.length > 0) {
      console.log('\n📅 Execution History:');
      executedResult.rows.forEach(row => {
        console.log(`${row.filename} - ${new Date(row.executed_at).toLocaleString()}`);
      });
    }
    
  } catch (error) {
    console.error('Error checking migration status:', error.message);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Create a new migration file
 */
function createMigration(name) {
  if (!name) {
    console.error('Migration name is required');
    process.exit(1);
  }
  
  const migrations = getMigrationFiles();
  const nextNumber = migrations.length > 0 
    ? parseInt(migrations[migrations.length - 1].filename.substring(0, 3)) + 1
    : 1;
  
  const filename = `${nextNumber.toString().padStart(3, '0')}_${name.toLowerCase().replace(/\s+/g, '_')}.sql`;
  const filepath = path.join(__dirname, filename);
  
  const template = `-- =====================================================
-- Coffee Shop Management System - Migration
-- File: ${filename}
-- Description: ${name}
-- =====================================================

-- Add your SQL statements here

-- Example:
-- CREATE TABLE example_table (
--     id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
--     name VARCHAR(255) NOT NULL,
--     created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
-- );

-- CREATE INDEX idx_example_table_name ON example_table(name);

-- =====================================================
-- END OF MIGRATION
-- =====================================================
`;
  
  fs.writeFileSync(filepath, template);
  console.log(`✅ Created migration file: ${filename}`);
}

/**
 * Rollback last migration (use with caution!)
 */
async function rollbackLastMigration() {
  const client = await pool.connect();
  
  try {
    const result = await client.query(
      'SELECT filename FROM migrations ORDER BY executed_at DESC LIMIT 1'
    );
    
    if (result.rows.length === 0) {
      console.log('No migrations to rollback');
      return;
    }
    
    const lastMigration = result.rows[0].filename;
    console.log(`⚠️  Rolling back migration: ${lastMigration}`);
    
    // Remove from migrations table
    await client.query('DELETE FROM migrations WHERE filename = $1', [lastMigration]);
    
    console.log(`✅ Rollback completed for: ${lastMigration}`);
    console.log('⚠️  Note: You may need to manually undo database changes');
    
  } catch (error) {
    console.error('Rollback failed:', error.message);
    throw error;
  } finally {
    client.release();
  }
}

// CLI Interface
async function main() {
  const command = process.argv[2];
  const arg = process.argv[3];
  
  try {
    switch (command) {
      case 'up':
      case 'migrate':
        await runMigrations();
        break;
        
      case 'status':
        await checkMigrationStatus();
        break;
        
      case 'create':
        createMigration(arg);
        break;
        
      case 'rollback':
        await rollbackLastMigration();
        break;
        
      default:
        console.log(`
🗄️  Coffee Shop Database Migration Tool

Usage:
  node migrate.js <command> [options]

Commands:
  up, migrate    Run all pending migrations
  status         Show migration status
  create <name>  Create a new migration file
  rollback       Rollback the last migration (use with caution!)

Examples:
  node migrate.js up
  node migrate.js status
  node migrate.js create "add_menu_table"
  node migrate.js rollback

Environment Variables:
  DB_HOST        Database host (default: localhost)
  DB_PORT        Database port (default: 5432)
  DB_NAME        Database name (default: coffee_shop_db)
  DB_USER        Database user (default: postgres)
  DB_PASSWORD    Database password
  DB_SSL         Use SSL connection (default: false)
        `);
    }
  } catch (error) {
    console.error('Migration tool error:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = {
  runMigrations,
  checkMigrationStatus,
  createMigration,
  rollbackLastMigration
};
