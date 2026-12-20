import { randomUUID } from 'node:crypto'
import type { Pool, PoolClient, QueryResultRow } from 'pg'
import { ConflictError, ValidationError } from '../errors.js'

export interface PlanAttribute {
  id: string
  name: string
  description: string
  businessImportance: string
  active: boolean
}

export interface PlanComponent {
  id: string
  name: string
  description: string
  active: boolean
}

export interface PlanCapability {
  id: string
  name: string
  description: string
  expectedOutcome: string
  connections: { componentId: string; attributeId: string }[]
  active: boolean
}

export interface PlanRisk {
  id: string
  statement: string
  businessImpact: string
  likelihood: string
  rationale: string
  attributeId: string
  componentId: string
  capabilityId: string
  status: string
}

export interface PlanMission {
  id: string
  title: string
  question: string
  notes: string
  capabilityIds: string[]
  releaseId?: string | null
  status: 'Draft' | 'Active' | 'Archived'
  reviewRequired: boolean
  sessions: { id?: string; date: string; status: string }[]
}

export interface PlanWorkspace {
  attributes: PlanAttribute[]
  components: PlanComponent[]
  capabilities: PlanCapability[]
  risks: PlanRisk[]
  missions: PlanMission[]
}

interface EntityConfig {
  table: string
  idColumn: string
  fields: readonly { column: string; value: (item: Record<string, unknown>) => unknown }[]
}

interface RelationshipConfig {
  table: string
  idColumn: string
  parents: readonly { column: string; table: string; idColumn: string }[]
  ownerIndex: number
  fields: readonly string[]
}

interface DesiredRelationship {
  ids: string[]
  fields: unknown[]
}

interface LinkRow extends QueryResultRow {
  LinkId: string
  LogicalEntityId: string
  VersionNumber: number
  IsActive: boolean
  CreatedBy: string
  RowVersion: number
  [key: string]: unknown
}

const attributeConfig: EntityConfig = {
  table: 'Attribute',
  idColumn: 'AttributeId',
  fields: [
    { column: 'Name', value: (item) => item.name },
    { column: 'Description', value: (item) => item.description || null },
    { column: 'BusinessImpact', value: (item) => item.businessImportance || null },
    { column: 'Priority', value: () => null }
  ]
}

const componentConfig: EntityConfig = {
  table: 'Component',
  idColumn: 'ComponentId',
  fields: [
    { column: 'Name', value: (item) => item.name },
    { column: 'Description', value: (item) => item.description || null },
    { column: 'ComponentType', value: () => null },
    { column: 'Criticality', value: () => null }
  ]
}

const capabilityConfig: EntityConfig = {
  table: 'Capability',
  idColumn: 'CapabilityId',
  fields: [
    { column: 'Name', value: (item) => item.name },
    { column: 'Description', value: (item) => item.description || null },
    { column: 'CapabilityType', value: () => null },
    { column: 'ExpectedOutcome', value: (item) => item.expectedOutcome || null }
  ]
}

const riskConfig: EntityConfig = {
  table: 'Risk',
  idColumn: 'RiskId',
  fields: [
    { column: 'Title', value: (item) => item.statement },
    { column: 'Description', value: (item) => item.rationale || null },
    { column: 'Likelihood', value: (item) => item.likelihood || 'Not assessed' },
    { column: 'Impact', value: () => null },
    { column: 'BusinessImpact', value: (item) => item.businessImpact || null },
    { column: 'Rationale', value: (item) => item.rationale || null },
    { column: 'Status', value: (item) => item.status },
    { column: 'Owner', value: () => null }
  ]
}

const missionConfig: EntityConfig = {
  table: 'Mission',
  idColumn: 'MissionId',
  fields: [
    { column: 'Goal', value: (item) => item.title },
    { column: 'ExplorationQuestion', value: (item) => item.question },
    { column: 'Notes', value: (item) => item.notes || null },
    { column: 'Size', value: () => null },
    { column: 'Assumptions', value: () => null },
    { column: 'SetupInstructions', value: () => null },
    { column: 'ReleaseId', value: (item) => item.databaseReleaseId ?? null },
    { column: 'Status', value: (item) => item.status },
    { column: 'ReviewRequired', value: (item) => item.reviewRequired }
  ]
}

const relationshipConfigs: Record<string, RelationshipConfig> = {
  productAttribute: {
    table: 'ProductAttribute',
    idColumn: 'ProductAttributeId',
    parents: [
      { column: 'ProductId', table: 'Product', idColumn: 'ProductId' },
      { column: 'AttributeId', table: 'Attribute', idColumn: 'AttributeId' }
    ],
    ownerIndex: 0,
    fields: ['Priority', 'Rationale']
  },
  productComponent: {
    table: 'ProductComponent',
    idColumn: 'ProductComponentId',
    parents: [
      { column: 'ProductId', table: 'Product', idColumn: 'ProductId' },
      { column: 'ComponentId', table: 'Component', idColumn: 'ComponentId' }
    ],
    ownerIndex: 0,
    fields: ['Priority', 'Notes']
  },
  productRisk: {
    table: 'ProductRisk',
    idColumn: 'ProductRiskId',
    parents: [
      { column: 'ProductId', table: 'Product', idColumn: 'ProductId' },
      { column: 'RiskId', table: 'Risk', idColumn: 'RiskId' }
    ],
    ownerIndex: 0,
    fields: ['Priority', 'Status']
  },
  componentCapability: {
    table: 'ComponentCapability',
    idColumn: 'ComponentCapabilityId',
    parents: [
      { column: 'ComponentId', table: 'Component', idColumn: 'ComponentId' },
      { column: 'CapabilityId', table: 'Capability', idColumn: 'CapabilityId' }
    ],
    ownerIndex: 0,
    fields: ['Importance']
  },
  riskAttribute: {
    table: 'RiskAttribute',
    idColumn: 'RiskAttributeId',
    parents: [
      { column: 'RiskId', table: 'Risk', idColumn: 'RiskId' },
      { column: 'AttributeId', table: 'Attribute', idColumn: 'AttributeId' }
    ],
    ownerIndex: 0,
    fields: []
  },
  riskComponent: {
    table: 'RiskComponent',
    idColumn: 'RiskComponentId',
    parents: [
      { column: 'RiskId', table: 'Risk', idColumn: 'RiskId' },
      { column: 'ComponentId', table: 'Component', idColumn: 'ComponentId' }
    ],
    ownerIndex: 0,
    fields: []
  },
  riskCapability: {
    table: 'RiskCapability',
    idColumn: 'RiskCapabilityId',
    parents: [
      { column: 'RiskId', table: 'Risk', idColumn: 'RiskId' },
      { column: 'CapabilityId', table: 'Capability', idColumn: 'CapabilityId' }
    ],
    ownerIndex: 0,
    fields: []
  },
  missionCapability: {
    table: 'MissionCapability',
    idColumn: 'MissionCapabilityId',
    parents: [
      { column: 'MissionId', table: 'Mission', idColumn: 'MissionId' },
      { column: 'CapabilityId', table: 'Capability', idColumn: 'CapabilityId' }
    ],
    ownerIndex: 0,
    fields: []
  },
  capabilityPlacement: {
    table: 'CapabilityPlacement',
    idColumn: 'CapabilityPlacementId',
    parents: [
      { column: 'AttributeId', table: 'Attribute', idColumn: 'AttributeId' },
      { column: 'ComponentId', table: 'Component', idColumn: 'ComponentId' },
      { column: 'CapabilityId', table: 'Capability', idColumn: 'CapabilityId' }
    ],
    ownerIndex: 2,
    fields: []
  }
}

function relationshipKey(ids: readonly string[]): string {
  return ids.join(':')
}

function valuesMatch(row: Record<string, unknown>, columns: readonly string[], values: readonly unknown[]): boolean {
  return columns.every((column, index) => {
    const stored = row[column]
    const expected = values[index]
    if (stored instanceof Date && expected instanceof Date) return stored.getTime() === expected.getTime()
    return stored === expected || (stored == null && expected == null)
  })
}

async function findActiveEntityId(
  client: PoolClient,
  table: string,
  idColumn: string,
  logicalId: string
): Promise<string | undefined> {
  const result = await client.query<{ id: string }>(
    `SELECT "${idColumn}" AS id FROM "${table}"
     WHERE "LogicalEntityId" = $1 AND "IsActive" = TRUE`,
    [logicalId]
  )
  return result.rows[0]?.id
}

async function saveCoreEntity(
  client: PoolClient,
  config: EntityConfig,
  item: Record<string, unknown>,
  sessionId: string
): Promise<string> {
  const logicalId = String(item.id)
  const fields = config.fields.map((field) => field.value(item))
  const columns = config.fields.map((field) => `"${field.column}"`)
  const previousResult = await client.query<Record<string, unknown> & QueryResultRow>(
    `SELECT * FROM "${config.table}"
     WHERE "LogicalEntityId" = $1
     ORDER BY "VersionNumber" DESC
     LIMIT 1 FOR UPDATE`,
    [logicalId]
  )
  const previous = previousResult.rows[0]
  const active = item.active !== false
  if (previous && Boolean(previous.IsActive) === active &&
    config.fields.every((field, index) => valuesMatch(previous, [field.column], [fields[index]]))) {
    return String(previous[config.idColumn])
  }

  if (previous?.IsActive) {
    await client.query(
      `UPDATE "${config.table}"
       SET "IsActive" = FALSE, "LastEditedBy" = $2, "ChangeSource" = 'anonymous'
       WHERE "${config.idColumn}" = $1`,
      [previous[config.idColumn], sessionId]
    )
  }

  const versionNumber = Number(previous?.VersionNumber ?? 0) + 1
  const entityId = randomUUID()
  const createdBy = String(previous?.CreatedBy ?? sessionId)
  const insertColumns = [
    `"${config.idColumn}"`, '"LogicalEntityId"', '"VersionNumber"', ...columns,
    '"IsActive"', '"CreatedBy"', '"LastEditedBy"', '"ChangeSource"', '"ChangeReason"'
  ]
  const values = [entityId, logicalId, versionNumber, ...fields, active, createdBy, sessionId, 'anonymous', null]
  const placeholders = values.map((_, index) => `$${index + 1}`)
  await client.query(
    `INSERT INTO "${config.table}" (${insertColumns.join(', ')})
     VALUES (${placeholders.join(', ')})`,
    values
  )
  return entityId
}

async function reconcileRelationships(
  client: PoolClient,
  config: RelationshipConfig,
  ownerLogicalIds: string[],
  desired: DesiredRelationship[],
  currentIds: Map<string, string>,
  sessionId: string
): Promise<void> {
  if (!ownerLogicalIds.length) return
  const joins = config.parents.map((parent, index) =>
    `JOIN "${parent.table}" p${index} ON p${index}."${parent.idColumn}" = r."${parent.column}"`
  ).join('\n')
  const selectedParents = config.parents.flatMap((parent, index) => [
    `p${index}."LogicalEntityId" AS "Parent${index}LogicalId"`,
    `r."${parent.column}" AS "Parent${index}Id"`
  ])
  const selectedFields = config.fields.map((field, index) => `r."${field}" AS "Field${index}"`)
  const query = await client.query<LinkRow>(
    `SELECT r."${config.idColumn}" AS "LinkId", r."LogicalEntityId", r."VersionNumber", r."IsActive", r."CreatedBy",
            r."RowVersion", ${[...selectedParents, ...selectedFields].join(', ')}
     FROM "${config.table}" r
     ${joins}
     WHERE p${config.ownerIndex}."LogicalEntityId" = ANY($1::uuid[])
     ORDER BY r."LogicalEntityId", r."VersionNumber" DESC`,
    [ownerLogicalIds]
  )

  const latestByEntity = new Map<string, LinkRow>()
  for (const row of query.rows) {
    if (!latestByEntity.has(row.LogicalEntityId)) latestByEntity.set(row.LogicalEntityId, row)
  }
  const latestByPair = new Map<string, LinkRow>()
  for (const row of latestByEntity.values()) {
    const ids = config.parents.map((_, index) => String(row[`Parent${index}LogicalId`]))
    const key = relationshipKey(ids)
    const current = latestByPair.get(key)
    if (!current || Number(row.VersionNumber) > Number(current.VersionNumber)) latestByPair.set(key, row)
  }

  const desiredByPair = new Map(desired.map((link) => [relationshipKey(link.ids), link]))
  const saveLink = async (
    link: DesiredRelationship,
    previous?: LinkRow
  ): Promise<void> => {
    const parentIds = link.ids.map((id) => currentIds.get(id))
    if (parentIds.some((id) => !id)) return
    const entityId = randomUUID()
    const logicalId = previous?.LogicalEntityId ?? randomUUID()
    const versionNumber = Number(previous?.VersionNumber ?? 0) + 1
    const createdBy = String(previous?.CreatedBy ?? sessionId)
    const columns = [
      `"${config.idColumn}"`, '"LogicalEntityId"', '"VersionNumber"',
      ...config.parents.map((parent) => `"${parent.column}"`),
      ...config.fields.map((field) => `"${field}"`),
      '"IsActive"', '"CreatedBy"', '"LastEditedBy"', '"ChangeSource"', '"ChangeReason"'
    ]
    const values = [
      entityId, logicalId, versionNumber, ...parentIds, ...link.fields,
      true, createdBy, sessionId, 'anonymous', null
    ]
    await client.query(
      `INSERT INTO "${config.table}" (${columns.join(', ')})
       VALUES (${values.map((_, index) => `$${index + 1}`).join(', ')})`,
      values
    )
  }

  for (const [key, previous] of latestByPair) {
    const link = desiredByPair.get(key)
    if (!link) {
      if (previous.IsActive) {
        await client.query(
          `UPDATE "${config.table}"
           SET "IsActive" = FALSE, "LastEditedBy" = $2, "ChangeSource" = 'anonymous'
           WHERE "${config.idColumn}" = $1`,
          [previous.LinkId, sessionId]
        )
      }
      continue
    }

    const expectedParentIds = link.ids.map((id) => currentIds.get(id))
    const sameParents = expectedParentIds.every((id, index) => id === previous[`Parent${index}Id`])
    const sameFields = config.fields.every((_, index) =>
      valuesMatch(previous, [`Field${index}`], [link.fields[index]]))
    desiredByPair.delete(key)
    if (previous.IsActive && sameParents && sameFields) continue
    if (previous.IsActive) {
      await client.query(
        `UPDATE "${config.table}"
         SET "IsActive" = FALSE, "LastEditedBy" = $2, "ChangeSource" = 'anonymous'
         WHERE "${config.idColumn}" = $1`,
        [previous.LinkId, sessionId]
      )
    }
    await saveLink(link, previous)
  }

  for (const link of desiredByPair.values()) {
    await saveLink(link, latestByPair.get(relationshipKey(link.ids)))
  }
}

export class PlanningDao {
  constructor(private readonly pool: Pool) {}

  async findWorkspace(productId: string): Promise<{ data: PlanWorkspace; rowVersion: string }> {
    const productResult = await this.pool.query<{ LogicalEntityId: string }>(
      `SELECT "LogicalEntityId" FROM "Product" WHERE "LogicalEntityId" = $1 AND "IsActive" = TRUE`,
      [productId]
    )
    const productLogicalId = productResult.rows[0]?.LogicalEntityId
    if (!productLogicalId) throw new Error('Product not found.')

    const latestRows = async <Row extends QueryResultRow>(
      table: string,
      idColumn: string,
      scopeSql: string,
      scopeValues: unknown[]
    ): Promise<Row[]> => {
      const result = await this.pool.query<Row>(
        `WITH scoped AS (${scopeSql})
         SELECT DISTINCT ON (e."LogicalEntityId") e.*
         FROM "${table}" e
         JOIN scoped s ON s."LogicalEntityId" = e."LogicalEntityId"
         ORDER BY e."LogicalEntityId", e."VersionNumber" DESC`,
        scopeValues
      )
      return result.rows
    }

    const attributes = await latestRows<Record<string, unknown> & QueryResultRow>(
      'Attribute', 'AttributeId',
      `SELECT DISTINCT a."LogicalEntityId"
       FROM "ProductAttribute" pa
       JOIN "Product" p ON p."ProductId" = pa."ProductId"
       JOIN "Attribute" a ON a."AttributeId" = pa."AttributeId"
       WHERE p."LogicalEntityId" = $1`,
      [productLogicalId]
    )
    const components = await latestRows<Record<string, unknown> & QueryResultRow>(
      'Component', 'ComponentId',
      `SELECT DISTINCT c."LogicalEntityId"
       FROM "ProductComponent" pc
       JOIN "Product" p ON p."ProductId" = pc."ProductId"
       JOIN "Component" c ON c."ComponentId" = pc."ComponentId"
       WHERE p."LogicalEntityId" = $1`,
      [productLogicalId]
    )
    const risks = await latestRows<Record<string, unknown> & QueryResultRow>(
      'Risk', 'RiskId',
      `SELECT DISTINCT r."LogicalEntityId"
       FROM "ProductRisk" pr
       JOIN "Product" p ON p."ProductId" = pr."ProductId"
       JOIN "Risk" r ON r."RiskId" = pr."RiskId"
       WHERE p."LogicalEntityId" = $1`,
      [productLogicalId]
    )
    const capabilities = await latestRows<Record<string, unknown> & QueryResultRow>(
      'Capability', 'CapabilityId',
      `SELECT DISTINCT cap."LogicalEntityId"
       FROM "ComponentCapability" cc
       JOIN "Component" c ON c."ComponentId" = cc."ComponentId"
       JOIN "ProductComponent" pc ON pc."ComponentId" = c."ComponentId"
       JOIN "Product" p ON p."ProductId" = pc."ProductId"
       JOIN "Capability" cap ON cap."CapabilityId" = cc."CapabilityId"
       WHERE p."LogicalEntityId" = $1`,
      [productLogicalId]
    )
    const capabilityIds = capabilities.map((item) => String(item.LogicalEntityId))
    const missions = capabilityIds.length
      ? await latestRows<Record<string, unknown> & QueryResultRow>(
        'Mission', 'MissionId',
        `SELECT DISTINCT m."LogicalEntityId"
         FROM "MissionCapability" mc
         JOIN "Mission" m ON m."MissionId" = mc."MissionId"
         JOIN "Capability" c ON c."CapabilityId" = mc."CapabilityId"
         WHERE c."LogicalEntityId" = ANY($1::uuid[])`,
        [capabilityIds]
      )
      : []

    const riskIds = risks.map((item) => String(item.LogicalEntityId))
    const riskRelations = async (table: string, parentColumn: string, targetColumn: string) => {
      if (!riskIds.length) return new Map<string, string>()
      const result = await this.pool.query<{ riskId: string; targetId: string }>(
        `SELECT r."LogicalEntityId" AS "riskId", t."LogicalEntityId" AS "targetId"
         FROM "${table}" link
         JOIN "Risk" r ON r."RiskId" = link."RiskId"
         JOIN "${parentColumn === 'AttributeId' ? 'Attribute' : parentColumn === 'ComponentId' ? 'Component' : 'Capability'}" t
           ON t."${targetColumn}" = link."${parentColumn}"
         WHERE link."IsActive" = TRUE AND r."LogicalEntityId" = ANY($1::uuid[])`,
        [riskIds]
      )
      return new Map(result.rows.map((row) => [row.riskId, row.targetId]))
    }
    const [riskAttributes, riskComponents, riskCapabilities] = await Promise.all([
      riskRelations('RiskAttribute', 'AttributeId', 'AttributeId'),
      riskRelations('RiskComponent', 'ComponentId', 'ComponentId'),
      riskRelations('RiskCapability', 'CapabilityId', 'CapabilityId')
    ])

    const connectionResult = capabilityIds.length
      ? await this.pool.query<{ capabilityId: string; componentId: string; attributeId: string }>(
        `SELECT cap."LogicalEntityId" AS "capabilityId",
                c."LogicalEntityId" AS "componentId",
                a."LogicalEntityId" AS "attributeId"
         FROM "ActiveCapabilityPlacement" cp
         JOIN "Capability" cap ON cap."CapabilityId" = cp."CapabilityId"
         JOIN "Component" c ON c."ComponentId" = cp."ComponentId"
         JOIN "Attribute" a ON a."AttributeId" = cp."AttributeId"
         WHERE cap."LogicalEntityId" = ANY($1::uuid[])`,
        [capabilityIds]
      )
      : { rows: [] }
    const missionIds = missions.map((item) => String(item.LogicalEntityId))
    const missionCapabilityResult = missionIds.length
      ? await this.pool.query<{ missionId: string; capabilityId: string }>(
        `SELECT m."LogicalEntityId" AS "missionId", c."LogicalEntityId" AS "capabilityId"
         FROM "ActiveMissionCapability" mc
         JOIN "Mission" m ON m."MissionId" = mc."MissionId"
         JOIN "Capability" c ON c."CapabilityId" = mc."CapabilityId"
         WHERE m."LogicalEntityId" = ANY($1::uuid[])`,
        [missionIds]
      )
      : { rows: [] }
    const releaseResult = missionIds.length
      ? await this.pool.query<{ missionId: string; releaseId: string | null }>(
        `SELECT m."LogicalEntityId" AS "missionId", r."LogicalEntityId" AS "releaseId"
         FROM "Mission" m
         LEFT JOIN "Release" r ON r."ReleaseId" = m."ReleaseId"
         WHERE m."LogicalEntityId" = ANY($1::uuid[])
           AND m."IsActive" = TRUE`,
        [missionIds]
      )
      : { rows: [] }
    const missionSessionsResult = missionIds.length
      ? await this.pool.query<{ missionId: string; id: string; date: Date; status: string }>(
        `SELECT m."LogicalEntityId" AS "missionId", s."LogicalEntityId" AS id,
                s."StartedAt" AS date, s."Status" AS status
         FROM "Session" s
         JOIN "Mission" m ON m."MissionId" = s."MissionId"
         WHERE m."LogicalEntityId" = ANY($1::uuid[]) AND s."IsActive" = TRUE
         ORDER BY s."StartedAt" DESC`,
        [missionIds]
      )
      : { rows: [] }

    const linkResult = await this.pool.query(
      `SELECT "RowVersion" FROM "WorkspaceRevision"
       WHERE "Scope" = 'plan' AND "WorkspaceId" = $1`,
      [productLogicalId]
    )
    const data: PlanWorkspace = {
      attributes: attributes.map((row) => ({
        id: String(row.LogicalEntityId),
        name: String(row.Name),
        description: String(row.Description ?? ''),
        businessImportance: String(row.BusinessImpact ?? ''),
        active: Boolean(row.IsActive)
      })),
      components: components.map((row) => ({
        id: String(row.LogicalEntityId),
        name: String(row.Name),
        description: String(row.Description ?? ''),
        active: Boolean(row.IsActive)
      })),
      capabilities: capabilities.map((row) => ({
        id: String(row.LogicalEntityId),
        name: String(row.Name),
        description: String(row.Description ?? ''),
        expectedOutcome: String(row.ExpectedOutcome ?? ''),
        active: Boolean(row.IsActive),
        connections: connectionResult.rows
          .filter((connection) => connection.capabilityId === row.LogicalEntityId)
          .map(({ componentId, attributeId }) => ({ componentId, attributeId }))
      })),
      risks: risks.map((row) => ({
        id: String(row.LogicalEntityId),
        statement: String(row.Title),
        businessImpact: String(row.BusinessImpact ?? ''),
        likelihood: String(row.Likelihood ?? ''),
        rationale: String(row.Rationale ?? row.Description ?? ''),
        attributeId: riskAttributes.get(String(row.LogicalEntityId)) ?? '',
        componentId: riskComponents.get(String(row.LogicalEntityId)) ?? '',
        capabilityId: riskCapabilities.get(String(row.LogicalEntityId)) ?? '',
        status: String(row.Status)
      })),
      missions: missions.map((row) => ({
        id: String(row.LogicalEntityId),
        title: String(row.Goal),
        question: String(row.ExplorationQuestion),
        notes: String(row.Notes ?? ''),
        releaseId: releaseResult.rows.find((item) => item.missionId === row.LogicalEntityId)?.releaseId ?? null,
        status: row.Status as PlanMission['status'],
        reviewRequired: Boolean(row.ReviewRequired),
        capabilityIds: missionCapabilityResult.rows
          .filter((link) => link.missionId === row.LogicalEntityId)
          .map((link) => link.capabilityId),
        sessions: missionSessionsResult.rows
          .filter((session) => session.missionId === row.LogicalEntityId)
          .map((session) => ({
            id: session.id,
            date: session.date.toISOString(),
            status: session.status === 'InProgress' ? 'In Progress'
              : session.status === 'Ended' || session.status === 'Reviewed' ? 'Completed'
                : session.status
          }))
      }))
    }
    return {
      data,
      rowVersion: String(linkResult.rows[0]?.RowVersion ?? '1')
    }
  }

  async saveWorkspace(
    productId: string,
    expectedRowVersion: string,
    data: PlanWorkspace,
    sessionId: string
  ): Promise<{ data: PlanWorkspace; rowVersion: string }> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const productResult = await client.query<{ LogicalEntityId: string; ProductId: string }>(
        `SELECT "LogicalEntityId", "ProductId" FROM "Product"
         WHERE "LogicalEntityId" = $1 AND "IsActive" = TRUE FOR UPDATE`,
        [productId]
      )
      const product = productResult.rows[0]
      if (!product) throw new ConflictError('Product not found or inactive.')

      await client.query(
        `INSERT INTO "WorkspaceRevision" ("Scope", "WorkspaceId", "RowVersion")
         VALUES ('plan', $1, 1) ON CONFLICT ("Scope", "WorkspaceId") DO NOTHING`,
        [product.LogicalEntityId]
      )
      const revisionResult = await client.query<{ RowVersion: string }>(
        `SELECT "RowVersion" FROM "WorkspaceRevision"
         WHERE "Scope" = 'plan' AND "WorkspaceId" = $1 FOR UPDATE`,
        [product.LogicalEntityId]
      )
      if (String(revisionResult.rows[0]?.RowVersion) !== expectedRowVersion) {
        throw new ConflictError('The product plan changed after it was loaded. Reload and retry.')
      }

      const currentIds = new Map<string, string>()
      currentIds.set(product.LogicalEntityId, product.ProductId)
      const saveCollection = async (
        config: EntityConfig,
        items: Record<string, unknown>[]
      ): Promise<void> => {
        for (const item of items) {
          const id = String(item.id)
          const entityId = await saveCoreEntity(client, config, item, sessionId)
          if (item.active !== false) currentIds.set(id, entityId)
        }
      }

      await saveCollection(attributeConfig, data.attributes as unknown as Record<string, unknown>[])
      await saveCollection(componentConfig, data.components as unknown as Record<string, unknown>[])
      await saveCollection(capabilityConfig, data.capabilities as unknown as Record<string, unknown>[])
      await saveCollection(riskConfig, data.risks as unknown as Record<string, unknown>[])

      for (const capability of data.capabilities) {
        for (const connection of capability.connections) {
          if (!currentIds.has(connection.attributeId) || !currentIds.has(connection.componentId)) {
            throw new ValidationError('A Capability placement must reference an active Product priority and area.')
          }
        }
      }

      const releases = data.missions
        .map((mission) => mission.releaseId)
        .filter((id): id is string => Boolean(id))
      for (const releaseId of releases) {
        const releaseResult = await client.query<{ ReleaseId: string }>(
          `SELECT "ReleaseId" FROM "Release"
           WHERE "LogicalEntityId" = $1 AND "IsActive" = TRUE`,
          [releaseId]
        )
        if (releaseResult.rows[0]) currentIds.set(releaseId, releaseResult.rows[0].ReleaseId)
      }
      for (const mission of data.missions) {
        if (mission.status === 'Active' && !mission.releaseId) {
          throw new ValidationError('An active Mission must belong to a Release.')
        }
        if (mission.status === 'Active' && mission.capabilityIds.length === 0) {
          throw new ValidationError('An active Mission must have at least one linked Capability.')
        }
        if (mission.status === 'Active' && mission.capabilityIds.some((id) =>
          !data.capabilities.some((capability) => capability.id === id && capability.active)
        )) {
          throw new ValidationError('An active Mission can only link active Capabilities.')
        }
      }
      await saveCollection(missionConfig, data.missions.map((mission) => ({
        ...mission,
        databaseReleaseId: mission.releaseId ? currentIds.get(mission.releaseId) : null
      })) as unknown as Record<string, unknown>[])

      const desired = (ids: string[][], fields?: unknown[][]): DesiredRelationship[] =>
        ids.map((linkIds, index) => ({ ids: linkIds, fields: fields?.[index] ?? [] }))
      const productAttributes = data.attributes.map((item) => [product.LogicalEntityId, item.id])
      const productComponents = data.components.map((item) => [product.LogicalEntityId, item.id])
      const productRisks = data.risks.map((item) => [product.LogicalEntityId, item.id])
      const riskAttributes = data.risks.filter((item) => item.attributeId).map((item) => [item.id, item.attributeId])
      const riskComponents = data.risks.filter((item) => item.componentId).map((item) => [item.id, item.componentId])
      const riskCapabilities = data.risks.filter((item) => item.capabilityId).map((item) => [item.id, item.capabilityId])
      const capabilityPlacements = data.capabilities.flatMap((capability) =>
        capability.connections.map((connection) => [connection.attributeId, connection.componentId, capability.id]))
      const componentCapabilities = [...new Map(data.capabilities.flatMap((capability) =>
        capability.connections.map((connection) => [`${connection.componentId}:${capability.id}`, [connection.componentId, capability.id]])
      )).values()]
      const unplacedCapabilityIds = data.capabilities
        .filter((capability) => capability.active && capability.connections.length === 0)
        .map((capability) => capability.id)
      const existingUnplacedLinks = unplacedCapabilityIds.length
        ? await client.query<{ componentId: string; capabilityId: string }>(
          `SELECT DISTINCT c."LogicalEntityId" AS "componentId",
                  cap."LogicalEntityId" AS "capabilityId"
           FROM "ComponentCapability" cc
           JOIN "Component" c ON c."ComponentId" = cc."ComponentId" AND c."IsActive" = TRUE
           JOIN "Capability" cap ON cap."CapabilityId" = cc."CapabilityId"
           WHERE cc."IsActive" = TRUE AND cap."LogicalEntityId" = ANY($1::uuid[])`,
          [unplacedCapabilityIds]
        )
        : { rows: [] }
      for (const capabilityId of unplacedCapabilityIds) {
        if (!existingUnplacedLinks.rows.some((link) => link.capabilityId === capabilityId)) {
          throw new ValidationError('Every new active Capability must have at least one ACC placement.')
        }
      }
      const completeComponentCapabilities = [...new Map([
        ...componentCapabilities,
        ...existingUnplacedLinks.rows.map((link) => [link.componentId, link.capabilityId])
      ].map((link) => [`${link[0]}:${link[1]}`, link])).values()]
      const missionCapabilities = data.missions.flatMap((mission) =>
        mission.capabilityIds.map((capabilityId) => [mission.id, capabilityId]))

      await reconcileRelationships(client, relationshipConfigs.productAttribute, [product.LogicalEntityId],
        desired(productAttributes, data.attributes.map(() => [null, null])), currentIds, sessionId)
      await reconcileRelationships(client, relationshipConfigs.productComponent, [product.LogicalEntityId],
        desired(productComponents, data.components.map(() => [null, null])), currentIds, sessionId)
      await reconcileRelationships(client, relationshipConfigs.productRisk, [product.LogicalEntityId],
        desired(productRisks, data.risks.map((item) => [null, item.status])), currentIds, sessionId)
      await reconcileRelationships(client, relationshipConfigs.componentCapability,
        data.components.map((item) => item.id),
        desired(completeComponentCapabilities, completeComponentCapabilities.map(() => [null])), currentIds, sessionId)
      await reconcileRelationships(client, relationshipConfigs.riskAttribute, data.risks.map((item) => item.id),
        desired(riskAttributes), currentIds, sessionId)
      await reconcileRelationships(client, relationshipConfigs.riskComponent, data.risks.map((item) => item.id),
        desired(riskComponents), currentIds, sessionId)
      await reconcileRelationships(client, relationshipConfigs.riskCapability, data.risks.map((item) => item.id),
        desired(riskCapabilities), currentIds, sessionId)
      await reconcileRelationships(client, relationshipConfigs.capabilityPlacement,
        data.capabilities.map((item) => item.id),
        desired(capabilityPlacements), currentIds, sessionId)
      await reconcileRelationships(client, relationshipConfigs.missionCapability,
        data.missions.map((item) => item.id),
        desired(missionCapabilities), currentIds, sessionId)

      await client.query(
        `UPDATE "WorkspaceRevision" SET "RowVersion" = "RowVersion" + 1
         WHERE "Scope" = 'plan' AND "WorkspaceId" = $1`,
        [product.LogicalEntityId]
      )
      await client.query('COMMIT')
    } catch (error) {
      try {
        await client.query('ROLLBACK')
      } catch (rollbackError) {
        console.error('Planning workspace rollback failed:', rollbackError)
      }
      throw error
    } finally {
      client.release()
    }
    return this.findWorkspace(productId)
  }
}
