import { randomUUID } from 'node:crypto'
import type { QueryResultRow } from 'pg'
import { ConflictError } from '../errors.js'

export interface ProductDaoResult<Row extends QueryResultRow = QueryResultRow> {
  rows: Row[]
  rowCount: number | null
}

interface ProductDaoQueryable {
  query<Row extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[]
  ): Promise<ProductDaoResult<Row>>
}

export interface ProductDaoClient extends ProductDaoQueryable {
  release(): void
}

export interface ProductDaoPool extends ProductDaoQueryable {
  connect(): Promise<ProductDaoClient>
}

export interface VisitorSession {
  id: string
}

export interface NewProduct {
  name: string
  description: string
  teamName: string
}

export interface ProductChanges {
  name?: string
  description?: string
  teamName?: string
  status?: string
  changeReason?: string
}

interface ProductRow extends QueryResultRow {
  ProductId: string
  LogicalEntityId: string
  VersionNumber: number
  Name: string
  Description: string | null
  Owner: string | null
  Status: string
}

interface ProductRelationshipRow extends QueryResultRow {
  LogicalEntityId: string
  VersionNumber: number
  ChangeReason: string | null
}

interface ProductRelationshipConfig {
  table: 'ProductAttribute' | 'ProductComponent' | 'ProductRisk'
  idColumn: 'ProductAttributeId' | 'ProductComponentId' | 'ProductRiskId'
  copiedColumns: readonly string[]
}

const productRelationshipConfigs: readonly ProductRelationshipConfig[] = [
  {
    table: 'ProductAttribute',
    idColumn: 'ProductAttributeId',
    copiedColumns: ['AttributeId', 'Priority', 'Rationale']
  },
  {
    table: 'ProductComponent',
    idColumn: 'ProductComponentId',
    copiedColumns: ['ComponentId', 'Priority', 'Notes']
  },
  {
    table: 'ProductRisk',
    idColumn: 'ProductRiskId',
    copiedColumns: ['RiskId', 'Priority', 'Status']
  }
]

export class ProductDao {
  constructor(private readonly pool: ProductDaoPool) {}

  async findActive(): Promise<QueryResultRow[]> {
    const result = await this.pool.query(`
      SELECT
        p."LogicalEntityId" AS id,
        p."Name" AS name,
        COALESCE(p."Description", '') AS description,
        COALESCE(p."Owner", '') AS "teamName",
        p."Status" AS status,
        p."CreatedDate" AS "createdAt",
        p."LastEditedDate" AS "updatedAt",
        p."RowVersion" AS "rowVersion",
        COALESCE((
          SELECT jsonb_agg(a."Name" ORDER BY a."AttributeId")
          FROM "ActiveProductAttribute" pa
          JOIN "Attribute" a ON a."AttributeId" = pa."AttributeId"
          WHERE pa."ProductId" = p."ProductId"
        ), '[]'::jsonb) AS attributes,
        COALESCE((
          SELECT jsonb_agg(c."Name" ORDER BY c."ComponentId")
          FROM "ActiveProductComponent" pc
          JOIN "Component" c ON c."ComponentId" = pc."ComponentId"
          WHERE pc."ProductId" = p."ProductId"
        ), '[]'::jsonb) AS components,
        COALESCE((
          SELECT jsonb_agg(capabilities."Name" ORDER BY capabilities."CapabilityId")
          FROM (
            SELECT DISTINCT cap."CapabilityId", cap."Name"
            FROM "ActiveProductComponent" pc
            JOIN "ActiveComponentCapability" cc
              ON cc."ComponentId" = pc."ComponentId"
            JOIN "Capability" cap ON cap."CapabilityId" = cc."CapabilityId"
            WHERE pc."ProductId" = p."ProductId"
          ) capabilities
        ), '[]'::jsonb) AS capabilities
      FROM "Product" p
      WHERE p."IsActive" = TRUE
      ORDER BY p."CreatedDate" DESC, p."ProductId" ASC
    `)
    return result.rows
  }

  async create(product: NewProduct, session: VisitorSession): Promise<QueryResultRow> {
    const productId = randomUUID()
    const result = await this.pool.query(
      `INSERT INTO "Product" (
        "ProductId", "LogicalEntityId", "VersionNumber", "Name", "Description",
        "Owner", "Status", "CreatedBy", "LastEditedBy", "ChangeSource"
      )
      VALUES ($1, $1, 1, $2, $3, $4, 'Active', $5, $5, 'anonymous')
      RETURNING
        "LogicalEntityId" AS id,
        "Name" AS name,
        COALESCE("Description", '') AS description,
        COALESCE("Owner", '') AS "teamName",
        "CreatedDate" AS "createdAt",
        "LastEditedDate" AS "updatedAt",
        "RowVersion" AS "rowVersion"`,
      [productId, product.name, product.description, product.teamName, session.id]
    )
    return result.rows[0]
  }

  async changeProduct(
    productId: string,
    changes: ProductChanges,
    expectedRowVersion: string,
    session: VisitorSession
  ): Promise<string> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const previousResult = await client.query<ProductRow>(
        `UPDATE "Product"
        SET "IsActive" = FALSE, "LastEditedBy" = $2, "ChangeSource" = 'anonymous'
        WHERE "LogicalEntityId" = $1 AND "IsActive" = TRUE AND "RowVersion" = $3
        RETURNING *`,
        [productId, session.id, expectedRowVersion]
      )
      const previous = previousResult.rows[0]
      if (!previous) {
        throw new ConflictError('Product not found, inactive, or changed by another user.')
      }

      const newProductId = randomUUID()
      await client.query(
        `INSERT INTO "Product" (
          "ProductId", "LogicalEntityId", "VersionNumber", "Name", "Description",
          "Owner", "Status", "CreatedBy", "LastEditedBy", "ChangeSource", "ChangeReason"
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $10, $8, 'anonymous', $9)`,
        [
          newProductId,
          previous.LogicalEntityId,
          previous.VersionNumber + 1,
          changes.name ?? previous.Name,
          changes.description ?? previous.Description,
          changes.teamName ?? previous.Owner,
          changes.status ?? previous.Status,
          session.id,
          changes.changeReason ?? null,
          previous.CreatedBy
        ]
      )

      for (const relationship of productRelationshipConfigs) {
        await this.recreateRelationships(client, relationship, previous.ProductId, newProductId, session.id)
      }

      await client.query('COMMIT')
      return productId
    } catch (error) {
      try {
        await client.query('ROLLBACK')
      } catch (rollbackError) {
        console.error('Product change rollback failed:', rollbackError)
      }
      throw error
    } finally {
      client.release()
    }
  }

  private async recreateRelationships(
    client: ProductDaoClient,
    relationship: ProductRelationshipConfig,
    previousProductId: string,
    newProductId: string,
    sessionId: string
  ): Promise<void> {
    const retired = await client.query<ProductRelationshipRow>(
      `UPDATE "${relationship.table}"
      SET "IsActive" = FALSE, "LastEditedBy" = $2, "ChangeSource" = 'anonymous'
      WHERE "ProductId" = $1 AND "IsActive" = TRUE
      RETURNING *`,
      [previousProductId, sessionId]
    )

    const columns = relationship.copiedColumns.map((column) => `"${column}"`)
    const insertColumns = [
      `"${relationship.idColumn}"`,
      '"LogicalEntityId"',
      '"VersionNumber"',
      '"ProductId"',
      ...columns,
      '"IsActive"',
      '"CreatedBy"',
      '"LastEditedBy"',
      '"ChangeSource"',
      '"ChangeReason"'
    ]
    const placeholders = insertColumns.map((_, index) => `$${index + 1}`)

    for (const previous of retired.rows) {
      const copiedValues = relationship.copiedColumns.map((column) => previous[column])
      await client.query(
        `INSERT INTO "${relationship.table}" (${insertColumns.join(', ')})
        VALUES (${placeholders.join(', ')})`,
        [
          randomUUID(),
          previous.LogicalEntityId,
          previous.VersionNumber + 1,
          newProductId,
          ...copiedValues,
          true,
          previous.CreatedBy,
          sessionId,
          'anonymous',
          previous.ChangeReason
        ]
      )
    }
  }
}
