import { readFile } from 'node:fs/promises'
import dotenv from 'dotenv'
import { Client, Pool } from 'pg'

dotenv.config()

const host = process.env.DB_HOST || 'localhost'
const user = process.env.DB_USER || 'postgres'
const password = process.env.DB_PASSWORD || 'password'
const port = Number.parseInt(process.env.DB_PORT || '5432', 10)
const database = process.env.DB_NAME || 'ashlar_db'
const confirmation = process.env.CONFIRM_DB_TEARDOWN

async function run(): Promise<void> {
  if (confirmation !== database) {
    throw new Error(
      `Refusing to tear down "${database}". Set CONFIRM_DB_TEARDOWN to the exact database name to continue.`
    )
  }

  const adminClient = new Client({ host, user, password, port, database: 'postgres' })
  await adminClient.connect()
  let databaseExists: boolean
  try {
    const result = await adminClient.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [database]
    )
    databaseExists = result.rows.length > 0
  } finally {
    await adminClient.end()
  }

  if (!databaseExists) {
    console.log(`Database does not exist; nothing to tear down: ${database}`)
    return
  }

  const teardownSql = await readFile(new URL('../sql/teardown.sql', import.meta.url), 'utf8')
  const pool = new Pool({
    host,
    user,
    password,
    database,
    port,
    max: 1,
    options: '-c timezone=UTC'
  })

  try {
    const connection = await pool.connect()
    try {
      await connection.query('BEGIN')
      await connection.query(teardownSql)
      await connection.query('COMMIT')
      console.log(`Database schema removed from: ${database}`)
    } catch (error) {
      try {
        await connection.query('ROLLBACK')
      } catch (rollbackError) {
        console.error('Database teardown rollback failed:', rollbackError)
      }
      throw error
    } finally {
      connection.release()
    }
  } finally {
    await pool.end()
  }
}

run().catch((error: unknown) => {
  console.error('Database teardown failed:', error)
  process.exitCode = 1
})
