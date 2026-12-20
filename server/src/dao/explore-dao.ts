import { randomUUID } from 'node:crypto'
import type { Pool, PoolClient, QueryResultRow } from 'pg'
import { ConflictError, ValidationError } from '../errors.js'

export interface ExploreWorkspace {
  releases: {
    id: string
    name: string
    startDate: string
    endDate: string
    missionRefs: { productId: string; missionId: string }[]
  }[]
  sessions: {
    id: string
    productId: string
    missionId: string
    releaseIdSnapshot: string | null
    releaseNameSnapshot: string | null
    charterSnapshot: {
      title: string
      question: string
      notes: string
      capabilities: { id: string; name: string; description: string }[]
    }
    status: 'InProgress' | 'Paused' | 'Ended' | 'Reviewed'
    startedAt: string
    endedAt: string | null
    elapsedMs: number
    activeSince: string | null
    observations: {
      id: string
      narrative: string
      unexpected: boolean
      capabilityIds: string[]
      createdAt: string
    }[]
    debrief: {
      fields: {
        whatExplored: string
        whatHappened: string
        whatOthersKnow: string
        businessMeaning: string
        nextSteps: string
      }
      savedAt: string
    } | null
  }[]
  feedback: {
    id: string
    sessionId: string
    headline: string
    businessImpact: string
    suggestedImprovement: string
    capabilityIds: string[]
    observationIds: string[]
    createdAt: string
  }[]
}

interface SessionRow extends QueryResultRow {
  SessionId: string
  LogicalEntityId: string
  MissionId: string
  ReleaseIdSnapshot: string | null
  CharterSnapshot: Record<string, unknown>
  Status: ExploreWorkspace['sessions'][number]['status']
  StartedAt: Date
  EndedAt: Date | null
  ElapsedMs: string | number
  ActiveSince: Date | null
}

const exploreWorkspaceId = '00000000-0000-4000-8000-000000000001'

function isSameDate(left: unknown, right: unknown): boolean {
  if (left == null || right == null) return left == null && right == null
  const leftDate = left instanceof Date ? left : new Date(String(left))
  const rightDate = right instanceof Date ? right : new Date(String(right))
  return leftDate.getTime() === rightDate.getTime()
}

function formatDebrief(fields: Record<string, string>): string {
  return Object.entries(fields)
    .filter(([, value]) => value.trim())
    .map(([label, value]) => `${label}: ${value.trim()}`)
    .join('\n\n')
}

export class ExploreDao {
  constructor(private readonly pool: Pool) {}

  async findWorkspace(): Promise<{ data: ExploreWorkspace; rowVersion: string }> {
    const revision = await this.pool.query<{ RowVersion: string }>(
      `SELECT "RowVersion" FROM "WorkspaceRevision"
       WHERE "Scope" = 'explore' AND "WorkspaceId" = $1`,
      [exploreWorkspaceId]
    )
    const releaseResult = await this.pool.query<{
      LogicalEntityId: string
      Name: string
      StartDate: string
      EndDate: string
    }>(
      `SELECT DISTINCT ON (r."LogicalEntityId")
              r."LogicalEntityId", r."Name", r."StartDate"::text, r."EndDate"::text
       FROM "Release" r
       WHERE r."IsActive" = TRUE
       ORDER BY r."LogicalEntityId", r."VersionNumber" DESC`
    )
    const assignmentResult = await this.pool.query<{
      releaseId: string
      productId: string
      missionId: string
    }>(
      `SELECT r."LogicalEntityId" AS "releaseId",
              p."LogicalEntityId" AS "productId",
              m."LogicalEntityId" AS "missionId"
       FROM "Mission" m
       JOIN "Release" r ON r."ReleaseId" = m."ReleaseId"
       JOIN "MissionCapability" mc ON mc."MissionId" = m."MissionId" AND mc."IsActive" = TRUE
       JOIN "Capability" cap ON cap."CapabilityId" = mc."CapabilityId" AND cap."IsActive" = TRUE
       JOIN "ComponentCapability" cc ON cc."CapabilityId" = cap."CapabilityId" AND cc."IsActive" = TRUE
       JOIN "ProductComponent" pc ON pc."ComponentId" = cc."ComponentId" AND pc."IsActive" = TRUE
       JOIN "Product" p ON p."ProductId" = pc."ProductId" AND p."IsActive" = TRUE
       WHERE m."IsActive" = TRUE AND r."IsActive" = TRUE
       GROUP BY r."LogicalEntityId", p."LogicalEntityId", m."LogicalEntityId"`
    )
    const releases = releaseResult.rows.map((row) => ({
      id: row.LogicalEntityId,
      name: row.Name,
      startDate: row.StartDate,
      endDate: row.EndDate,
      missionRefs: assignmentResult.rows
        .filter((item) => item.releaseId === row.LogicalEntityId)
        .map((item) => ({ productId: item.productId, missionId: item.missionId }))
    }))

    const sessionResult = await this.pool.query<SessionRow>(
      `SELECT DISTINCT ON (s."LogicalEntityId")
              s."LogicalEntityId", s."MissionId", s."ReleaseIdSnapshot",
              s."CharterSnapshot", s."Status", s."StartedAt", s."EndedAt",
              s."ElapsedMs", s."ActiveSince"
       FROM "Session" s
       WHERE s."IsActive" = TRUE
       ORDER BY s."LogicalEntityId", s."VersionNumber" DESC`
    )
    const sessionIds = sessionResult.rows.map((row) => row.LogicalEntityId)
    const observationResult = sessionIds.length
      ? await this.pool.query<{
        id: string
        sessionId: string
        narrative: string
        unexpected: boolean
        isDebrief: boolean
        debriefFields: Record<string, string> | null
        createdAt: Date
      }>(
        `SELECT o."LogicalEntityId" AS id, s."LogicalEntityId" AS "sessionId",
                o."Narrative" AS narrative, o."IsOffCharter" AS unexpected,
                o."IsDebrief" AS "isDebrief", o."DebriefFields" AS "debriefFields",
                o."CreatedDate" AS "createdAt"
         FROM "Observation" o
         JOIN "Session" s ON s."SessionId" = o."SessionId"
         WHERE o."IsActive" = TRUE AND s."LogicalEntityId" = ANY($1::uuid[])
         ORDER BY o."CreatedDate"`,
        [sessionIds]
      )
      : { rows: [] }
    const observationIds = observationResult.rows
      .filter((row) => !row.isDebrief)
      .map((row) => row.id)
    const observationCapabilityResult = observationIds.length
      ? await this.pool.query<{ observationId: string; capabilityId: string }>(
        `SELECT o."LogicalEntityId" AS "observationId",
                c."LogicalEntityId" AS "capabilityId"
         FROM "ActiveObservationCapability" oc
         JOIN "Observation" o ON o."ObservationId" = oc."ObservationId"
         JOIN "Capability" c ON c."CapabilityId" = oc."CapabilityId"
         WHERE o."LogicalEntityId" = ANY($1::uuid[])`,
        [observationIds]
      )
      : { rows: [] }
    const feedbackResult = sessionIds.length
      ? await this.pool.query<{
        id: string
        sessionId: string
        headline: string
        businessImpact: string | null
        suggestedImprovement: string | null
        createdAt: Date
      }>(
        `SELECT f."LogicalEntityId" AS id, s."LogicalEntityId" AS "sessionId",
                f."Headline" AS headline, f."BusinessImpact" AS "businessImpact",
                f."SuggestedImprovement" AS "suggestedImprovement", f."CreatedDate" AS "createdAt"
         FROM "Feedback" f
         JOIN "Session" s ON s."SessionId" = f."SessionId"
         WHERE f."IsActive" = TRUE AND s."LogicalEntityId" = ANY($1::uuid[])
         ORDER BY f."CreatedDate"`,
        [sessionIds]
      )
      : { rows: [] }
    const feedbackIds = feedbackResult.rows.map((row) => row.id)
    const feedbackCapabilityResult = feedbackIds.length
      ? await this.pool.query<{ feedbackId: string; capabilityId: string }>(
        `SELECT f."LogicalEntityId" AS "feedbackId", c."LogicalEntityId" AS "capabilityId"
         FROM "ActiveFeedbackCapability" fc
         JOIN "Feedback" f ON f."FeedbackId" = fc."FeedbackId"
         JOIN "Capability" c ON c."CapabilityId" = fc."CapabilityId"
         WHERE f."LogicalEntityId" = ANY($1::uuid[])`,
        [feedbackIds]
      )
      : { rows: [] }
    const feedbackObservationResult = feedbackIds.length
      ? await this.pool.query<{ feedbackId: string; observationId: string }>(
        `SELECT f."LogicalEntityId" AS "feedbackId", o."LogicalEntityId" AS "observationId"
         FROM "ActiveFeedbackObservation" fo
         JOIN "Feedback" f ON f."FeedbackId" = fo."FeedbackId"
         JOIN "Observation" o ON o."ObservationId" = fo."ObservationId"
         WHERE f."LogicalEntityId" = ANY($1::uuid[])`,
        [feedbackIds]
      )
      : { rows: [] }

    const data: ExploreWorkspace = {
      releases,
      sessions: sessionResult.rows.map((row) => {
        const snapshot = row.CharterSnapshot
        const sessionObservations = observationResult.rows.filter((item) => item.sessionId === row.LogicalEntityId)
        const debriefObservation = sessionObservations.find((item) => item.isDebrief)
        const capabilities = Array.isArray(snapshot.capabilities)
          ? snapshot.capabilities as ExploreWorkspace['sessions'][number]['charterSnapshot']['capabilities']
          : []
        return {
          id: row.LogicalEntityId,
          productId: String(snapshot.productId ?? ''),
          missionId: String(snapshot.missionId ?? ''),
          releaseIdSnapshot: row.ReleaseIdSnapshot,
          releaseNameSnapshot: typeof snapshot.releaseNameSnapshot === 'string' ? snapshot.releaseNameSnapshot : null,
          charterSnapshot: {
            title: String(snapshot.title ?? ''),
            question: String(snapshot.question ?? ''),
            notes: String(snapshot.notes ?? ''),
            capabilities
          },
          status: row.Status,
          startedAt: row.StartedAt.toISOString(),
          endedAt: row.EndedAt?.toISOString() ?? null,
          elapsedMs: Number(row.ElapsedMs),
          activeSince: row.ActiveSince?.toISOString() ?? null,
          observations: sessionObservations.filter((item) => !item.isDebrief).map((item) => ({
            id: item.id,
            narrative: item.narrative,
            unexpected: item.unexpected,
            capabilityIds: observationCapabilityResult.rows
              .filter((link) => link.observationId === item.id)
              .map((link) => link.capabilityId),
            createdAt: item.createdAt.toISOString()
          })),
          debrief: debriefObservation?.debriefFields ? {
            fields: debriefObservation.debriefFields as ExploreWorkspace['sessions'][number]['debrief'] extends infer D
              ? D extends { fields: infer F } ? F : never
              : never,
            savedAt: debriefObservation.createdAt.toISOString()
          } : null
        }
      }),
      feedback: feedbackResult.rows.map((row) => ({
        id: row.id,
        sessionId: row.sessionId,
        headline: row.headline,
        businessImpact: row.businessImpact ?? '',
        suggestedImprovement: row.suggestedImprovement ?? '',
        capabilityIds: feedbackCapabilityResult.rows
          .filter((link) => link.feedbackId === row.id)
          .map((link) => link.capabilityId),
        observationIds: feedbackObservationResult.rows
          .filter((link) => link.feedbackId === row.id)
          .map((link) => link.observationId),
        createdAt: row.createdAt.toISOString()
      }))
    }
    return { data, rowVersion: String(revision.rows[0]?.RowVersion ?? '1') }
  }

  async saveWorkspace(
    expectedRowVersion: string,
    data: ExploreWorkspace,
    sessionId: string
  ): Promise<{ data: ExploreWorkspace; rowVersion: string }> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(
        `INSERT INTO "WorkspaceRevision" ("Scope", "WorkspaceId", "RowVersion")
         VALUES ('explore', $1, 1) ON CONFLICT ("Scope", "WorkspaceId") DO NOTHING`,
        [exploreWorkspaceId]
      )
      const revisionResult = await client.query<{ RowVersion: string }>(
        `SELECT "RowVersion" FROM "WorkspaceRevision"
         WHERE "Scope" = 'explore' AND "WorkspaceId" = $1 FOR UPDATE`,
        [exploreWorkspaceId]
      )
      if (String(revisionResult.rows[0]?.RowVersion) !== expectedRowVersion) {
        throw new ConflictError('Explore data changed after it was loaded. Reload and retry.')
      }

      const releaseIds = new Map<string, string>()
      for (const release of data.releases) {
        const latestResult = await client.query<Record<string, unknown> & QueryResultRow>(
          `SELECT * FROM "Release" WHERE "LogicalEntityId" = $1
           ORDER BY "VersionNumber" DESC LIMIT 1 FOR UPDATE`,
          [release.id]
        )
        const latest = latestResult.rows[0]
        const unchanged = latest && latest.IsActive &&
          latest.Name === release.name &&
          isSameDate(latest.StartDate, release.startDate) &&
          isSameDate(latest.EndDate, release.endDate)
        if (unchanged) {
          releaseIds.set(release.id, String(latest.ReleaseId))
          continue
        }
        if (latest?.IsActive) {
          await client.query(
            `UPDATE "Release" SET "IsActive" = FALSE, "LastEditedBy" = $2, "ChangeSource" = 'anonymous'
             WHERE "ReleaseId" = $1`,
            [latest.ReleaseId, sessionId]
          )
        }
        const releaseId = randomUUID()
        const version = Number(latest?.VersionNumber ?? 0) + 1
        const createdBy = String(latest?.CreatedBy ?? sessionId)
        await client.query(
          `INSERT INTO "Release" (
            "ReleaseId", "LogicalEntityId", "VersionNumber", "Name", "StartDate", "EndDate",
            "CreatedBy", "LastEditedBy", "ChangeSource", "ChangeReason"
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'anonymous', NULL)`,
          [releaseId, release.id, version, release.name, release.startDate, release.endDate, createdBy, sessionId]
        )
        releaseIds.set(release.id, releaseId)
      }

      await this.updateMissionAssignments(client, data.releases, releaseIds, sessionId)
      await this.saveSessions(client, data.sessions, sessionId)
      await this.saveFeedback(client, data.feedback, sessionId)

      await client.query(
        `UPDATE "WorkspaceRevision" SET "RowVersion" = "RowVersion" + 1
         WHERE "Scope" = 'explore' AND "WorkspaceId" = $1`,
        [exploreWorkspaceId]
      )
      await client.query('COMMIT')
    } catch (error) {
      try {
        await client.query('ROLLBACK')
      } catch (rollbackError) {
        console.error('Explore workspace rollback failed:', rollbackError)
      }
      throw error
    } finally {
      client.release()
    }
    return this.findWorkspace()
  }

  private async updateMissionAssignments(
    client: PoolClient,
    releases: ExploreWorkspace['releases'],
    releaseIds: Map<string, string>,
    sessionId: string
  ): Promise<void> {
    const desired = new Map<string, string>()
    const productMissionRefs: { productId: string; missionId: string }[] = []
    for (const release of releases) {
      for (const ref of release.missionRefs) {
        productMissionRefs.push(ref)
        const existing = desired.get(ref.missionId)
        if (existing && existing !== release.id) {
          throw new ValidationError('A Mission can belong to only one Release at a time.')
        }
        desired.set(ref.missionId, release.id)
      }
    }
    for (const ref of productMissionRefs) {
      const linkedProduct = await client.query(
        `SELECT 1
         FROM "Mission" m
         JOIN "MissionCapability" mc ON mc."MissionId" = m."MissionId" AND mc."IsActive" = TRUE
         JOIN "Capability" cap ON cap."CapabilityId" = mc."CapabilityId" AND cap."IsActive" = TRUE
         JOIN "ComponentCapability" cc ON cc."CapabilityId" = cap."CapabilityId" AND cc."IsActive" = TRUE
         JOIN "ProductComponent" pc ON pc."ComponentId" = cc."ComponentId" AND pc."IsActive" = TRUE
         JOIN "Product" p ON p."ProductId" = pc."ProductId" AND p."IsActive" = TRUE
         WHERE m."LogicalEntityId" = $1 AND p."LogicalEntityId" = $2 AND m."IsActive" = TRUE`,
        [ref.missionId, ref.productId]
      )
      if (!linkedProduct.rowCount) {
        throw new ValidationError('A Release Mission reference must match its Product.')
      }
    }
    const currentResult = await client.query<Record<string, unknown> & QueryResultRow>(
      `SELECT m.*
       FROM "Mission" m
       WHERE m."IsActive" = TRUE
       ORDER BY m."LogicalEntityId"
       FOR UPDATE`
    )
    const currentByMission = new Map(currentResult.rows.map((row) => [String(row.LogicalEntityId), row]))
    const allMissionIds = new Set([...currentByMission.keys(), ...desired.keys()])
    for (const missionId of allMissionIds) {
      const previous = currentByMission.get(missionId)
      if (!previous) throw new ValidationError('A Release references a Mission that no longer exists.')
      const releaseLogicalId = desired.get(missionId) ?? null
      const releaseId = releaseLogicalId ? releaseIds.get(releaseLogicalId) : null
      if (releaseLogicalId && !releaseId) throw new ValidationError('A Release assignment is invalid.')
      const nextStatus = releaseId ? previous.Status : previous.Status === 'Active' ? 'Draft' : previous.Status
      if (previous.ReleaseId === releaseId && previous.Status === nextStatus) continue

      await client.query(
        `UPDATE "Mission" SET "IsActive" = FALSE, "LastEditedBy" = $2, "ChangeSource" = 'anonymous'
         WHERE "MissionId" = $1`,
        [previous.MissionId, sessionId]
      )
      const missionIdVersion = randomUUID()
      const nextVersion = Number(previous.VersionNumber) + 1
      const createdBy = String(previous.CreatedBy)
      await client.query(
        `INSERT INTO "Mission" (
          "MissionId", "LogicalEntityId", "VersionNumber", "ReleaseId", "Goal",
          "ExplorationQuestion", "Notes", "Size", "Assumptions", "SetupInstructions",
          "Status", "ReviewRequired", "IsActive", "CreatedBy", "LastEditedBy",
          "ChangeSource", "ChangeReason"
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, TRUE, $13, $14, 'anonymous', $15)`,
        [
          missionIdVersion, missionId, nextVersion, releaseId, previous.Goal,
          previous.ExplorationQuestion, previous.Notes, previous.Size, previous.Assumptions,
          previous.SetupInstructions, nextStatus, previous.ReviewRequired, createdBy,
          sessionId, previous.ChangeReason
        ]
      )
      const links = await client.query<Record<string, unknown> & QueryResultRow>(
        `UPDATE "MissionCapability" SET "IsActive" = FALSE, "LastEditedBy" = $2,
                "ChangeSource" = 'anonymous'
         WHERE "MissionId" = $1 AND "IsActive" = TRUE RETURNING *`,
        [previous.MissionId, sessionId]
      )
      for (const link of links.rows) {
        await client.query(
          `INSERT INTO "MissionCapability" (
            "MissionCapabilityId", "LogicalEntityId", "VersionNumber", "MissionId",
            "CapabilityId", "IsActive", "CreatedBy", "LastEditedBy", "ChangeSource", "ChangeReason"
          ) VALUES ($1, $2, $3, $4, $5, TRUE, $6, $7, 'anonymous', $8)`,
          [
            randomUUID(), link.LogicalEntityId, Number(link.VersionNumber) + 1,
            missionIdVersion, link.CapabilityId, link.CreatedBy, sessionId, link.ChangeReason
          ]
        )
      }
    }
  }

  private async saveSessions(
    client: PoolClient,
    sessions: ExploreWorkspace['sessions'],
    sessionId: string
  ): Promise<void> {
    for (const session of sessions) {
      const existingResult = await client.query<SessionRow>(
        `SELECT s.* FROM "Session" s
         WHERE s."LogicalEntityId" = $1 AND s."IsActive" = TRUE
         ORDER BY s."VersionNumber" DESC LIMIT 1 FOR UPDATE`,
        [session.id]
      )
      const existing = existingResult.rows[0]
      if (!existing) {
        if (session.status !== 'InProgress') {
          throw new ValidationError('New exploration sessions must start in progress.')
        }
        const missionResult = await client.query<Record<string, unknown> & QueryResultRow>(
          `SELECT m.*, r."LogicalEntityId" AS "ReleaseLogicalId", r."Name" AS "ReleaseName"
           FROM "Mission" m
           LEFT JOIN "Release" r ON r."ReleaseId" = m."ReleaseId" AND r."IsActive" = TRUE
           WHERE m."LogicalEntityId" = $1 AND m."IsActive" = TRUE
           ORDER BY m."VersionNumber" DESC LIMIT 1`,
          [session.missionId]
        )
        const mission = missionResult.rows[0]
        if (!mission || mission.Status !== 'Active' || !mission.ReleaseId) {
          throw new ValidationError('Only active Missions assigned to a Release can start a session.')
        }
        const capabilityResult = await client.query<{
          id: string
          name: string
          description: string | null
        }>(
          `SELECT c."LogicalEntityId" AS id, c."Name" AS name, c."Description" AS description
           FROM "ActiveMissionCapability" mc
           JOIN "Mission" m ON m."MissionId" = mc."MissionId"
           JOIN "Capability" c ON c."CapabilityId" = mc."CapabilityId"
           WHERE m."LogicalEntityId" = $1`,
          [session.missionId]
        )
        if (!capabilityResult.rows.length) {
          throw new ValidationError('The Mission must have at least one active Capability.')
        }
        const productCheck = await client.query(
          `SELECT 1
           FROM "Product" p
           JOIN "ProductComponent" pc ON pc."ProductId" = p."ProductId" AND pc."IsActive" = TRUE
           JOIN "ComponentCapability" cc ON cc."ComponentId" = pc."ComponentId" AND cc."IsActive" = TRUE
           JOIN "MissionCapability" mc ON mc."CapabilityId" = cc."CapabilityId" AND mc."IsActive" = TRUE
           JOIN "Mission" m ON m."MissionId" = mc."MissionId"
           WHERE p."LogicalEntityId" = $1 AND m."LogicalEntityId" = $2 AND p."IsActive" = TRUE`,
          [session.productId, session.missionId]
        )
        if (!productCheck.rowCount) throw new ValidationError('The selected Product is not linked to this Mission.')
        const snapshot = {
          productId: session.productId,
          missionId: session.missionId,
          title: mission.Goal,
          question: mission.ExplorationQuestion,
          notes: mission.Notes ?? '',
          releaseNameSnapshot: mission.ReleaseName ?? null,
          capabilities: capabilityResult.rows
        }
        await client.query(
          `INSERT INTO "Session" (
            "SessionId", "LogicalEntityId", "VersionNumber", "MissionId", "ReleaseIdSnapshot",
            "CharterSnapshot", "Status", "StartedAt", "ActiveSince", "ElapsedMs", "CreatedBy",
            "LastEditedBy", "ChangeSource", "ChangeReason"
          ) VALUES ($1, $1, 1, $2, $3, $4, 'InProgress', now(), now(), 0, $5, $5, 'anonymous', NULL)`,
          [
            session.id, mission.MissionId, mission.ReleaseLogicalId,
            JSON.stringify(snapshot), sessionId
          ]
        )
      } else {
        const snapshot = existing.CharterSnapshot
        if (snapshot.missionId !== session.missionId || snapshot.productId !== session.productId) {
          throw new ValidationError('The session Mission and Product cannot be changed.')
        }
        const currentElapsed = Number(existing.ElapsedMs)
        const desiredElapsed = Math.max(0, Math.trunc(session.elapsedMs))
        const ended = session.status === 'Ended' || session.status === 'Reviewed'
        const nextEndedAt = ended ? existing.EndedAt ?? new Date() : null
        const nextActiveSince = session.status === 'InProgress'
          ? session.activeSince ? new Date(session.activeSince) : existing.ActiveSince ?? new Date()
          : null
        if (existing.Status !== session.status || currentElapsed !== desiredElapsed ||
          !isSameDate(existing.ActiveSince, nextActiveSince) ||
          (existing.EndedAt?.getTime() ?? null) !== (nextEndedAt?.getTime() ?? null)) {
          const updated = await client.query(
            `UPDATE "Session"
             SET "Status" = $2, "ElapsedMs" = $3, "ActiveSince" = $4, "EndedAt" = $5,
                 "LastEditedBy" = $6, "ChangeSource" = 'anonymous'
             WHERE "SessionId" = $1 AND "RowVersion" = $7`,
            [
              existing.SessionId, session.status, desiredElapsed, nextActiveSince,
              nextEndedAt, sessionId, existing.RowVersion
            ]
          )
          if (!updated.rowCount) throw new ConflictError('The exploration session changed concurrently.')
        }
      }

      const sessionRow = await client.query<{ SessionId: string }>(
        `SELECT "SessionId" FROM "Session"
         WHERE "LogicalEntityId" = $1 AND "IsActive" = TRUE
         ORDER BY "VersionNumber" DESC LIMIT 1`,
        [session.id]
      )
      const databaseSessionId = sessionRow.rows[0]?.SessionId
      if (!databaseSessionId) throw new ConflictError('The exploration session is no longer active.')
      const observationRows = await client.query<{ LogicalEntityId: string }>(
        `SELECT "LogicalEntityId" FROM "Observation" WHERE "SessionId" = $1 AND "IsActive" = TRUE`,
        [databaseSessionId]
      )
      const storedObservationIds = new Set(observationRows.rows.map((row) => row.LogicalEntityId))
      for (const observation of session.observations) {
        if (storedObservationIds.has(observation.id)) continue
        const inserted = await client.query(
          `INSERT INTO "Observation" (
            "ObservationId", "LogicalEntityId", "VersionNumber", "SessionId", "Narrative",
            "IsOffCharter", "IsDebrief", "CreatedBy", "LastEditedBy", "ChangeSource", "ChangeReason"
          ) VALUES ($1, $1, 1, $2, $3, $4, FALSE, $5, $5, 'anonymous', NULL)`,
          [observation.id, databaseSessionId, observation.narrative, observation.unexpected, sessionId]
        )
        for (const capabilityId of observation.capabilityIds) {
          const capability = await client.query<{ CapabilityId: string }>(
            `SELECT c."CapabilityId"
             FROM "Capability" c
             JOIN "Session" s ON s."LogicalEntityId" = $1
             WHERE c."LogicalEntityId" = $2 AND c."IsActive" = TRUE
               AND s."CharterSnapshot"->'capabilities' @> $3::jsonb`,
            [session.id, capabilityId, JSON.stringify([{ id: capabilityId }])]
          )
          if (!capability.rows[0]) {
            throw new ValidationError('Observation capability tags must belong to the session snapshot.')
          }
          await this.insertObservationCapability(client, observation.id, databaseSessionId, capabilityId, sessionId)
        }
        void inserted
      }

      if (session.debrief) {
        const debriefExists = await client.query(
          `SELECT 1 FROM "Observation" WHERE "SessionId" = $1 AND "IsDebrief" = TRUE AND "IsActive" = TRUE`,
          [databaseSessionId]
        )
        if (!debriefExists.rowCount) {
          await client.query(
            `INSERT INTO "Observation" (
              "ObservationId", "LogicalEntityId", "VersionNumber", "SessionId", "Narrative",
              "IsOffCharter", "IsDebrief", "DebriefFields", "CreatedBy", "LastEditedBy",
              "ChangeSource", "ChangeReason"
            ) VALUES ($1, $1, 1, $2, $3, FALSE, TRUE, $4, $5, $5, 'anonymous', NULL)`,
            [
              randomUUID(), databaseSessionId, formatDebrief(session.debrief.fields),
              JSON.stringify(session.debrief.fields), sessionId
            ]
          )
        }
      }
    }
  }

  private async insertObservationCapability(
    client: PoolClient,
    observationLogicalId: string,
    sessionDatabaseId: string,
    capabilityLogicalId: string,
    sessionId: string
  ): Promise<void> {
    const parentRows = await client.query<{ ObservationId: string; CapabilityId: string }>(
      `SELECT o."ObservationId", c."CapabilityId"
       FROM "Observation" o CROSS JOIN "Capability" c
       WHERE o."LogicalEntityId" = $1 AND o."SessionId" = $2
         AND c."LogicalEntityId" = $3 AND c."IsActive" = TRUE`,
      [observationLogicalId, sessionDatabaseId, capabilityLogicalId]
    )
    const parents = parentRows.rows[0]
    if (!parents) throw new ValidationError('An observation tag references an unavailable Capability.')
    await client.query(
      `INSERT INTO "ObservationCapability" (
        "ObservationCapabilityId", "LogicalEntityId", "VersionNumber", "ObservationId",
        "CapabilityId", "CreatedBy", "LastEditedBy", "ChangeSource", "ChangeReason"
      ) VALUES ($1, $2, 1, $3, $4, $5, $5, 'anonymous', NULL)`,
      [randomUUID(), randomUUID(), parents.ObservationId, parents.CapabilityId, sessionId]
    )
  }

  private async saveFeedback(
    client: PoolClient,
    feedbackItems: ExploreWorkspace['feedback'],
    sessionId: string
  ): Promise<void> {
    for (const feedback of feedbackItems) {
      const exists = await client.query(
        `SELECT 1 FROM "Feedback" WHERE "LogicalEntityId" = $1`,
        [feedback.id]
      )
      if (exists.rowCount) continue
      const sessionResult = await client.query<{ SessionId: string }>(
        `SELECT "SessionId" FROM "Session" WHERE "LogicalEntityId" = $1 AND "IsActive" = TRUE`,
        [feedback.sessionId]
      )
      const sessionIdValue = sessionResult.rows[0]?.SessionId
      if (!sessionIdValue) throw new ValidationError('Feedback must reference an existing session.')
      const result = await client.query<{ FeedbackId: string }>(
        `INSERT INTO "Feedback" (
          "FeedbackId", "LogicalEntityId", "VersionNumber", "SessionId", "Headline",
          "BusinessImpact", "SuggestedImprovement", "CreatedBy", "LastEditedBy",
          "ChangeSource", "ChangeReason"
        ) VALUES ($1, $1, 1, $2, $3, $4, $5, $6, $6, 'anonymous', NULL)
        RETURNING "FeedbackId"`,
        [
          feedback.id, sessionIdValue, feedback.headline, feedback.businessImpact,
          feedback.suggestedImprovement, sessionId
        ]
      )
      const feedbackDatabaseId = result.rows[0].FeedbackId
      for (const capabilityLogicalId of feedback.capabilityIds) {
        const capability = await client.query<{ CapabilityId: string }>(
          `SELECT "CapabilityId" FROM "Capability"
           WHERE "LogicalEntityId" = $1 AND "IsActive" = TRUE`,
          [capabilityLogicalId]
        )
        if (!capability.rows[0]) throw new ValidationError('Feedback references an unavailable Capability.')
        await client.query(
          `INSERT INTO "FeedbackCapability" (
            "FeedbackCapabilityId", "LogicalEntityId", "VersionNumber", "FeedbackId",
            "CapabilityId", "CreatedBy", "LastEditedBy", "ChangeSource", "ChangeReason"
          ) VALUES ($1, $2, 1, $3, $4, $5, $5, 'anonymous', NULL)`,
          [randomUUID(), randomUUID(), feedbackDatabaseId, capability.rows[0].CapabilityId, sessionId]
        )
      }
      for (const observationLogicalId of feedback.observationIds) {
        const observation = await client.query<{ ObservationId: string }>(
          `SELECT "ObservationId" FROM "Observation"
           WHERE "LogicalEntityId" = $1 AND "SessionId" = $2 AND "IsDebrief" = FALSE`,
          [observationLogicalId, sessionIdValue]
        )
        if (!observation.rows[0]) throw new ValidationError('Feedback references an unavailable Observation.')
        await client.query(
          `INSERT INTO "FeedbackObservation" (
            "FeedbackObservationId", "LogicalEntityId", "VersionNumber", "FeedbackId",
            "ObservationId", "CreatedBy", "LastEditedBy", "ChangeSource", "ChangeReason"
          ) VALUES ($1, $2, 1, $3, $4, $5, $5, 'anonymous', NULL)`,
          [randomUUID(), randomUUID(), feedbackDatabaseId, observation.rows[0].ObservationId, sessionId]
        )
      }
    }
  }
}
