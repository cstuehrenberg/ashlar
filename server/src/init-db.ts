import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import dotenv from 'dotenv'
import { Client, Pool } from 'pg'

dotenv.config()

const host = process.env.DB_HOST || 'localhost'
const user = process.env.DB_USER || 'postgres'
const password = process.env.DB_PASSWORD || 'password'
const port = Number.parseInt(process.env.DB_PORT || '5432', 10)
const database = process.env.DB_NAME || 'ashlar_db'
const seedSampleData = process.env.SEED_SAMPLE_DATA === 'true'
const freshDatabaseBuild = process.env.ASHLAR_DATABASE_FRESH === 'true'

function quoteIdentifier(identifier: string): string {
  return `"${identifier.replace(/"/g, '""')}"`
}

async function createDatabase(): Promise<void> {
  const client = new Client({ host, user, password, port, database: 'postgres' })
  await client.connect()

  try {
    const result = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [database]
    )

    if (result.rows.length === 0) {
      await client.query(`CREATE DATABASE ${quoteIdentifier(database)}`)
    }

    await client.query(
      `ALTER DATABASE ${quoteIdentifier(database)} SET timezone TO 'UTC'`
    )
    console.log(`Database created or already exists: ${database}`)
  } finally {
    await client.end()
  }
}

async function createSchema(): Promise<void> {
  const schemaSql = await readFile(new URL('../sql/schema.sql', import.meta.url), 'utf8')
  const seedSql = seedSampleData
    ? await readFile(new URL('../sql/seed.sql', import.meta.url), 'utf8')
    : undefined
  const pool = new Pool({
    host,
    user,
    password,
    database,
    port,
    max: 5,
    options: '-c timezone=UTC'
  })

  try {
    const connection = await pool.connect()
    try {
      await connection.query('BEGIN')
      await connection.query(schemaSql)
      if (seedSql) {
        await connection.query(
          "SELECT set_config('ashlar.seed_session_id', $1, true)",
          [randomUUID()]
        )
        await connection.query(seedSql)
      }
      await connection.query('COMMIT')
    } catch (error) {
      try {
        await connection.query('ROLLBACK')
      } catch (rollbackError) {
        console.error('Database initialization rollback failed:', rollbackError)
      }
      throw error
    } finally {
      connection.release()
    }

    console.log('Plan and Explore database schema initialized.')
    if (seedSql) {
      console.log('Development fixture data inserted.')
    }
  } finally {
    await pool.end()
  }
}

async function run(): Promise<void> {
  try {
    if (seedSampleData && !freshDatabaseBuild) {
      throw new Error('Sample data can only be seeded by a build target that first tears down the application schema.')
    }
    await createDatabase()
    await createSchema()
    console.log('Database initialization complete.')
  } catch (error) {
    console.error('Database initialization failed:', error)
    process.exitCode = 1
  }
}

void run()
