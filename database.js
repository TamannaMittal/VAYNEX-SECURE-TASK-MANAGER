
const { Pool } = require("pg");
const types = require("pg").types;

types.setTypeParser(1082, (value) => value);
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
});

async function initializeDatabase() {
  // USERS TABLE
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(80) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // TASKS TABLE
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
      title VARCHAR(120) NOT NULL,
      description TEXT DEFAULT '',
      completed BOOLEAN DEFAULT FALSE,
      priority VARCHAR(10) NOT NULL DEFAULT 'medium',
      due_date DATE DEFAULT NULL,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // ADD PRIORITY TO EXISTING DATABASES
  await pool.query(`
    ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS priority
    VARCHAR(10) NOT NULL DEFAULT 'medium';
  `);

  // ADD DUE DATE TO EXISTING DATABASES
  await pool.query(`
    ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS due_date DATE DEFAULT NULL;
  `);

  // FIX INVALID PRIORITY VALUES
  await pool.query(`
    UPDATE tasks
    SET priority = 'medium'
    WHERE priority IS NULL
       OR priority NOT IN ('high', 'medium', 'low');
  `);

  // ADD PRIORITY VALIDATION
  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'valid_task_priority'
      ) THEN
        ALTER TABLE tasks
        ADD CONSTRAINT valid_task_priority
        CHECK (priority IN ('high', 'medium', 'low'));
      END IF;
    END $$;
  `);

  // INDEXES
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_tasks_user_id
    ON tasks(user_id);
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_tasks_priority
    ON tasks(priority);
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_tasks_due_date
    ON tasks(due_date);
  `);

  console.log("Database initialized successfully.");
}

module.exports = {
  pool,
  initializeDatabase,
};
