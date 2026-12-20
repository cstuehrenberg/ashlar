import { Pool } from 'pg'
import dotenv from 'dotenv'

dotenv.config()

const databaseConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
  database: process.env.DB_NAME || 'ashlar_db',
  port: Number.parseInt(process.env.DB_PORT || '5432', 10)
}

const pool = new Pool({
  ...databaseConfig,
  options: '-c timezone=UTC',
  max: 10
})

export default pool
