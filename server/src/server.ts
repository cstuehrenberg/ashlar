import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import express, { type NextFunction, type Request, type Response } from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import pool from './db.js'
import { ConflictError, ValidationError } from './errors.js'
import { ProductDao, type NewProduct, type ProductChanges, type VisitorSession } from './dao/product-dao.js'
import { PlanningDao, type PlanWorkspace } from './dao/planning-dao.js'
import { ExploreDao, type ExploreWorkspace } from './dao/explore-dao.js'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3000
const productDao = new ProductDao(pool)
const planningDao = new PlanningDao(pool)
const exploreDao = new ExploreDao(pool)

app.use(cors())
app.use(express.json({ limit: '100kb' }))

const sessionCookieName = 'ashlar_session_id'
const sessionSecret = process.env.SESSION_SECRET || 'ashlar-local-development-session-secret'
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET must be configured in production.')
}

function signSessionId(sessionId: string): string {
  return createHmac('sha256', sessionSecret).update(sessionId).digest('hex')
}

function readSessionId(cookieHeader: string | undefined): string | undefined {
  const cookie = cookieHeader
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookieName}=`))

  if (!cookie) return undefined

  const token = cookie.slice(sessionCookieName.length + 1)
  const separator = token.indexOf('.')
  if (separator < 0) return undefined

  const sessionId = token.slice(0, separator)
  const signature = token.slice(separator + 1)
  if (!uuidPattern.test(sessionId) || !/^[0-9a-f]{64}$/i.test(signature)) return undefined

  const expected = Buffer.from(signSessionId(sessionId), 'hex')
  const provided = Buffer.from(signature, 'hex')
  return timingSafeEqual(expected, provided) ? sessionId : undefined
}

app.use('/api', (req, res, next) => {
  const existingSessionId = readSessionId(req.headers.cookie)
  const sessionId = existingSessionId ?? randomUUID()
  res.locals.sessionId = sessionId

  if (!existingSessionId) {
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
    res.append(
      'Set-Cookie',
      `${sessionCookieName}=${sessionId}.${signSessionId(sessionId)}; Path=/; SameSite=Lax; Max-Age=28800${secure}`
    )
  }

  next()
})

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isUuid(value: string): boolean {
  return uuidPattern.test(value)
}

function parseNewProduct(value: unknown): (NewProduct & { sessionId: string }) | undefined {
  if (!isRecord(value)) return undefined
  const allowedFields = new Set(['name', 'description', 'teamName', 'sessionId'])
  if (Object.keys(value).some((field) => !allowedFields.has(field))) return undefined

  const name = typeof value.name === 'string' ? value.name.trim() : ''
  const description = typeof value.description === 'string' ? value.description.trim() : ''
  const teamName = typeof value.teamName === 'string' ? value.teamName.trim() : ''
  if (!name || !description || !teamName || name.length > 255 || teamName.length > 255 ||
    typeof value.sessionId !== 'string' || !isUuid(value.sessionId)) {
    return undefined
  }
  return { name, description, teamName, sessionId: value.sessionId }
}

function parseProductChanges(value: unknown): {
  changes: ProductChanges
  rowVersion: string
  sessionId: string
} | undefined {
  if (!isRecord(value)) return undefined
  const allowedFields = new Set([
    'name', 'description', 'teamName', 'status', 'changeReason', 'rowVersion', 'sessionId'
  ])
  if (Object.keys(value).some((field) => !allowedFields.has(field))) return undefined
  const rowVersion = parseRowVersion(value.rowVersion)
  if (!rowVersion || typeof value.sessionId !== 'string' || !isUuid(value.sessionId)) return undefined

  const changes: ProductChanges = {}
  let hasChange = false
  for (const field of ['name', 'description', 'teamName', 'status', 'changeReason'] as const) {
    if (!Object.prototype.hasOwnProperty.call(value, field)) continue
    const raw = value[field]
    if (typeof raw !== 'string') return undefined
    const normalized = raw.trim()
    if ((field === 'name' || field === 'teamName' || field === 'status') && !normalized) return undefined
    if ((field === 'name' || field === 'teamName') && normalized.length > 255) return undefined
    if (field === 'status' && normalized.length > 50) return undefined
    changes[field] = normalized
    hasChange = true
  }
  return hasChange ? { changes, rowVersion, sessionId: value.sessionId } : undefined
}

function parseRowVersion(value: unknown): string | undefined {
  const rowVersion = typeof value === 'string'
    ? value
    : typeof value === 'number' && Number.isSafeInteger(value)
      ? String(value)
      : ''
  return /^[1-9]\d*$/.test(rowVersion) ? rowVersion : undefined
}

function validUuid(value: unknown): value is string {
  return typeof value === 'string' && isUuid(value)
}

function parsePlanWorkspace(value: unknown): PlanWorkspace | undefined {
  if (!isRecord(value) || !Array.isArray(value.attributes) || !Array.isArray(value.components) ||
    !Array.isArray(value.capabilities) || !Array.isArray(value.risks) || !Array.isArray(value.missions)) return undefined
  if (!value.attributes.every((item) => isRecord(item) && validUuid(item.id) &&
    typeof item.name === 'string' && item.name.trim().length > 0 && item.name.length <= 255 &&
    typeof item.description === 'string' && typeof item.businessImportance === 'string' &&
    typeof item.active === 'boolean')) return undefined
  if (!value.components.every((item) => isRecord(item) && validUuid(item.id) &&
    typeof item.name === 'string' && item.name.trim().length > 0 && item.name.length <= 255 &&
    typeof item.description === 'string' && typeof item.active === 'boolean')) return undefined
  if (!value.capabilities.every((item) => isRecord(item) && validUuid(item.id) &&
    typeof item.name === 'string' && item.name.trim().length > 0 && item.name.length <= 255 &&
    typeof item.description === 'string' && typeof item.expectedOutcome === 'string' &&
    typeof item.active === 'boolean' && Array.isArray(item.connections) &&
    item.connections.every((connection: unknown) => isRecord(connection) &&
      validUuid(connection.componentId) && validUuid(connection.attributeId)))) return undefined
  if (!value.risks.every((item) => isRecord(item) && validUuid(item.id) &&
    typeof item.statement === 'string' && item.statement.trim().length > 0 &&
    typeof item.businessImpact === 'string' && typeof item.likelihood === 'string' &&
    typeof item.rationale === 'string' &&
    ['Assessed', 'Not Assessed', 'Requires Review'].includes(String(item.status)) &&
    (item.attributeId === '' || validUuid(item.attributeId)) &&
    (item.componentId === '' || validUuid(item.componentId)) &&
    (item.capabilityId === '' || validUuid(item.capabilityId)))) return undefined
  if (!value.missions.every((item) => isRecord(item) && validUuid(item.id) &&
    typeof item.title === 'string' && item.title.trim().length > 0 && item.title.length <= 255 &&
    typeof item.question === 'string' && item.question.trim().length > 0 &&
    typeof item.notes === 'string' && Array.isArray(item.capabilityIds) && item.capabilityIds.every(validUuid) &&
    (item.releaseId === undefined || item.releaseId === null || validUuid(item.releaseId)) &&
    ['Draft', 'Active', 'Archived'].includes(String(item.status)) &&
    typeof item.reviewRequired === 'boolean' && Array.isArray(item.sessions))) return undefined
  return value as unknown as PlanWorkspace
}

function parseWorkspaceMutation(value: unknown): {
  data: PlanWorkspace
  rowVersion: string
  sessionId: string
} | undefined {
  if (!isRecord(value)) return undefined
  const data = parsePlanWorkspace(value.data)
  const rowVersion = parseRowVersion(value.rowVersion)
  if (!data || !rowVersion || !validUuid(value.sessionId)) return undefined
  return { data, rowVersion, sessionId: value.sessionId }
}

function isStringRecord(value: unknown, keys: string[]): boolean {
  return isRecord(value) && keys.every((key) => typeof value[key] === 'string')
}

function parseExploreWorkspace(value: unknown): ExploreWorkspace | undefined {
  if (!isRecord(value) || !Array.isArray(value.releases) || !Array.isArray(value.sessions) ||
    !Array.isArray(value.feedback)) return undefined
  if (!value.releases.every((release) => isRecord(release) && validUuid(release.id) &&
    typeof release.name === 'string' && release.name.trim().length > 0 && release.name.length <= 255 &&
    typeof release.startDate === 'string' && typeof release.endDate === 'string' &&
    Array.isArray(release.missionRefs) && release.missionRefs.every((ref: unknown) => isRecord(ref) &&
      validUuid(ref.productId) && validUuid(ref.missionId)))) return undefined
  if (!value.sessions.every((session) => isRecord(session) && validUuid(session.id) &&
    validUuid(session.productId) && validUuid(session.missionId) &&
    (session.releaseIdSnapshot === null || validUuid(session.releaseIdSnapshot)) &&
    (session.releaseNameSnapshot === null || typeof session.releaseNameSnapshot === 'string') &&
    isRecord(session.charterSnapshot) && typeof session.charterSnapshot.title === 'string' &&
    typeof session.charterSnapshot.question === 'string' && typeof session.charterSnapshot.notes === 'string' &&
    Array.isArray(session.charterSnapshot.capabilities) &&
    session.charterSnapshot.capabilities.every((capability: unknown) => isRecord(capability) &&
      validUuid(capability.id) && typeof capability.name === 'string' && typeof capability.description === 'string') &&
    ['InProgress', 'Paused', 'Ended', 'Reviewed'].includes(String(session.status)) &&
    typeof session.startedAt === 'string' &&
    (session.endedAt === null || typeof session.endedAt === 'string') &&
    typeof session.elapsedMs === 'number' && Number.isFinite(session.elapsedMs) &&
    (session.activeSince === null || typeof session.activeSince === 'string') &&
    Array.isArray(session.observations) && session.observations.every((observation: unknown) =>
      isRecord(observation) && validUuid(observation.id) && typeof observation.narrative === 'string' &&
      typeof observation.unexpected === 'boolean' && Array.isArray(observation.capabilityIds) &&
      observation.capabilityIds.every(validUuid) && typeof observation.createdAt === 'string') &&
    (session.debrief === null || (isRecord(session.debrief) &&
      isStringRecord(session.debrief.fields, [
        'whatExplored', 'whatHappened', 'whatOthersKnow', 'businessMeaning', 'nextSteps'
      ]) && typeof session.debrief.savedAt === 'string')))) return undefined
  if (!value.feedback.every((feedback) => isRecord(feedback) && validUuid(feedback.id) &&
    validUuid(feedback.sessionId) && typeof feedback.headline === 'string' &&
    feedback.headline.trim().length > 0 && typeof feedback.businessImpact === 'string' &&
    typeof feedback.suggestedImprovement === 'string' && Array.isArray(feedback.capabilityIds) &&
    feedback.capabilityIds.every(validUuid) && Array.isArray(feedback.observationIds) &&
    feedback.observationIds.every(validUuid) && typeof feedback.createdAt === 'string')) return undefined
  return value as unknown as ExploreWorkspace
}

function parseExploreMutation(value: unknown): {
  data: ExploreWorkspace
  rowVersion: string
  sessionId: string
} | undefined {
  if (!isRecord(value)) return undefined
  const data = parseExploreWorkspace(value.data)
  const rowVersion = parseRowVersion(value.rowVersion)
  if (!data || !rowVersion || !validUuid(value.sessionId)) return undefined
  return { data, rowVersion, sessionId: value.sessionId }
}
function forwardErrors(
  handler: (request: Request, response: Response, next: NextFunction) => Promise<void>
) {
  return (request: Request, response: Response, next: NextFunction): void => {
    void handler(request, response, next).catch(next)
  }
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'Server is running', timestamp: new Date().toISOString() })
})

app.get('/api/products', forwardErrors(async (_req, res) => {
  res.json(await productDao.findActive())
}))

app.get('/api/products/:productId/workspace', forwardErrors(async (req, res) => {
  if (!isUuid(req.params.productId)) {
    res.status(400).json({ error: 'productId must be a UUID.' })
    return
  }
  res.json(await planningDao.findWorkspace(req.params.productId))
}))

app.put('/api/products/:productId/workspace', forwardErrors(async (req, res) => {
  if (!isUuid(req.params.productId)) {
    res.status(400).json({ error: 'productId must be a UUID.' })
    return
  }
  const mutation = parseWorkspaceMutation(req.body)
  if (!mutation) {
    res.status(400).json({ error: 'A valid workspace, rowVersion, and sessionId are required.' })
    return
  }
  if (mutation.sessionId !== res.locals.sessionId) {
    res.status(400).json({ error: 'sessionId must match the anonymous session cookie.' })
    return
  }
  res.json(await planningDao.saveWorkspace(
    req.params.productId,
    mutation.rowVersion,
    mutation.data,
    mutation.sessionId
  ))
}))

app.get('/api/explore', forwardErrors(async (_req, res) => {
  res.json(await exploreDao.findWorkspace())
}))

app.put('/api/explore', forwardErrors(async (req, res) => {
  const mutation = parseExploreMutation(req.body)
  if (!mutation) {
    res.status(400).json({ error: 'A valid Explore workspace, rowVersion, and sessionId are required.' })
    return
  }
  if (mutation.sessionId !== res.locals.sessionId) {
    res.status(400).json({ error: 'sessionId must match the anonymous session cookie.' })
    return
  }
  res.json(await exploreDao.saveWorkspace(
    mutation.rowVersion,
    mutation.data,
    mutation.sessionId
  ))
}))

app.post('/api/products', forwardErrors(async (req, res) => {
  const product = parseNewProduct(req.body)
  if (!product) {
    res.status(400).json({ error: 'name, description, teamName, and a valid sessionId are required.' })
    return
  }

  if (product.sessionId !== res.locals.sessionId) {
    res.status(400).json({ error: 'sessionId must match the anonymous session cookie.' })
    return
  }
  const session: VisitorSession = { id: product.sessionId }
  const createdProduct = await productDao.create(product, session)
  res.status(201).json(createdProduct)
}))

app.post('/api/products/:productId/changes', forwardErrors(async (req, res) => {
  if (!isUuid(req.params.productId)) {
    res.status(400).json({ error: 'productId must be a UUID.' })
    return
  }

  const request = parseProductChanges(req.body)
  if (!request) {
    res.status(400).json({
      error: 'Provide at least one editable field, a positive rowVersion, and a valid sessionId.'
    })
    return
  }

  if (request.sessionId !== res.locals.sessionId) {
    res.status(400).json({ error: 'sessionId must match the anonymous session cookie.' })
    return
  }
  const session: VisitorSession = { id: request.sessionId }
  const productId = await productDao.changeProduct(
    req.params.productId,
    request.changes,
    request.rowVersion,
    session
  )
  res.json({ productId })
}))

app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(error)
    return
  }

  if (error instanceof ConflictError) {
    res.status(409).json({ error: 'conflict', message: error.message })
    return
  }

  if (error instanceof ValidationError) {
    res.status(400).json({ error: error.message })
    return
  }

  if (isRecord(error) && error.code === '23505') {
    res.status(409).json({
      error: 'conflict',
      message: 'A record with the requested active identity already exists.'
    })
    return
  }

  if (isRecord(error) && error.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Request body must contain valid JSON.' })
    return
  }

  console.error('Unhandled API error:', error)
  res.status(500).json({ error: 'Internal server error' })
})

const server = app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`)
  console.log(`Environment: ${process.env.NODE_ENV}`)
})

function shutDown(): void {
  server.close((error) => {
    if (error) {
      console.error('Error closing HTTP server:', error)
      process.exitCode = 1
    }
    void pool.end().catch((poolError: unknown) => {
      console.error('Error closing PostgreSQL pool:', poolError)
      process.exitCode = 1
    })
  })
}

process.once('SIGINT', shutDown)
process.once('SIGTERM', shutDown)
