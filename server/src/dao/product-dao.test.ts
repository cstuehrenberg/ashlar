import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { QueryResultRow } from 'pg'
import { ConflictError } from '../errors.js'
import {
  ProductDao,
  type ProductDaoClient,
  type ProductDaoPool,
  type ProductDaoResult
} from './product-dao.js'

interface RecordedQuery {
  text: string
  values: unknown[]
}

class FakeClient implements ProductDaoClient {
  readonly queries: RecordedQuery[] = []
  released = false

  constructor(private readonly hasProduct: boolean) {}

  async query<Row extends QueryResultRow = QueryResultRow>(
    text: string,
    values: unknown[] = []
  ): Promise<ProductDaoResult<Row>> {
    this.queries.push({ text, values })

    let rows: QueryResultRow[] = []
    if (text.includes('UPDATE "Product"') && this.hasProduct) {
      rows = [{
        ProductId: '10000000-0000-4000-8000-000000000001',
        LogicalEntityId: '10000000-0000-4000-8000-000000000001',
        VersionNumber: 1,
        Name: 'Old name',
        Description: 'Description',
        Owner: 'Team',
        Status: 'Active',
        CreatedBy: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
      }]
    } else if (text.includes('UPDATE "ProductAttribute"')) {
      rows = [{
        LogicalEntityId: '50000000-0000-4000-8000-000000000001',
        VersionNumber: 1,
        AttributeId: '20000000-0000-4000-8000-000000000001',
        Priority: 2,
        Rationale: 'Auditability',
        CreatedBy: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        ChangeReason: null
      }]
    }

    return { rows: rows as Row[], rowCount: rows.length }
  }

  release(): void {
    this.released = true
  }
}

class FakePool implements ProductDaoPool {
  constructor(readonly client: FakeClient) {}

  async connect(): Promise<ProductDaoClient> {
    return this.client
  }

  async query<Row extends QueryResultRow = QueryResultRow>(
    _text: string,
    _values?: unknown[]
  ): Promise<ProductDaoResult<Row>> {
    throw new Error('Pool-level query was not expected in this test.')
  }
}

test('changeProduct versions the product and its active relationship in one transaction', async () => {
  const client = new FakeClient(true)
  const dao = new ProductDao(new FakePool(client))
  const sessionId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

  const logicalProductId = await dao.changeProduct(
    '10000000-0000-4000-8000-000000000001',
    { name: 'New name' },
    '7',
    { id: sessionId }
  )

  assert.equal(logicalProductId, '10000000-0000-4000-8000-000000000001')
  assert.equal(client.queries[0].text, 'BEGIN')
  assert.deepEqual(client.queries[1].values, [
    '10000000-0000-4000-8000-000000000001',
    sessionId,
    '7'
  ])
  const productInsert = client.queries.find((query) => query.text.includes('INSERT INTO "Product"'))
  assert.ok(productInsert)
  assert.equal(productInsert.values[1], '10000000-0000-4000-8000-000000000001')
  assert.equal(productInsert.values[2], 2)
  assert.equal(productInsert.values[3], 'New name')
  assert.equal(productInsert.values[7], sessionId)

  const relationshipInsert = client.queries.find((query) =>
    query.text.includes('INSERT INTO "ProductAttribute"')
  )
  assert.ok(relationshipInsert)
  assert.equal(relationshipInsert.values[1], '50000000-0000-4000-8000-000000000001')
  assert.equal(relationshipInsert.values[2], 2)
  assert.equal(relationshipInsert.values[3], productInsert.values[0])
  assert.equal(relationshipInsert.values[4], '20000000-0000-4000-8000-000000000001')
  assert.equal(relationshipInsert.values[8], 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
  assert.equal(client.queries[client.queries.length - 1]?.text, 'COMMIT')
  assert.equal(client.released, true)
})

test('changeProduct rolls back and reports a conflict when the expected row version is stale', async () => {
  const client = new FakeClient(false)
  const dao = new ProductDao(new FakePool(client))

  await assert.rejects(
    dao.changeProduct(
      '10000000-0000-4000-8000-000000000001',
      { name: 'New name' },
      '7',
      { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }
    ),
    ConflictError
  )

  assert.equal(client.queries[0].text, 'BEGIN')
  assert.ok(client.queries[1].text.includes('UPDATE "Product"'))
  assert.equal(client.queries[2].text, 'ROLLBACK')
  assert.equal(client.released, true)
})
