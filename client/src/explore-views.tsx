import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { apiRequest, readApiError } from './api'
import {
  loadPlanningData,
  loadPlanningWorkspace,
  savePlanningData,
  type MapCapability,
  type Mission,
  type PlanWorkspaceData,
  type PlanningProduct
} from './plan-views'

export interface ExploreProduct extends PlanningProduct {
  description: string
}

export type ExplorePageId = 'products' | 'map' | 'risk-assessment' | 'releases' | 'mission-queue' | 'sessions' | 'debriefs'

interface MissionReference {
  productId: string
  missionId: string
}

interface Release {
  id: string
  name: string
  startDate: string
  endDate: string
  missionRefs: MissionReference[]
}

interface CapabilitySnapshot {
  id: string
  name: string
  description: string
}

interface MissionSnapshot {
  title: string
  question: string
  notes: string
  capabilities: CapabilitySnapshot[]
}

interface Observation {
  id: string
  narrative: string
  unexpected: boolean
  capabilityIds: string[]
  createdAt: string
}

interface DebriefFields {
  whatExplored: string
  whatHappened: string
  whatOthersKnow: string
  businessMeaning: string
  nextSteps: string
}

interface SessionDebrief {
  fields: DebriefFields
  savedAt: string
}

interface ExplorationSession {
  id: string
  productId: string
  missionId: string
  releaseIdSnapshot: string | null
  releaseNameSnapshot: string | null
  charterSnapshot: MissionSnapshot
  status: 'InProgress' | 'Paused' | 'Ended' | 'Reviewed'
  startedAt: string
  endedAt: string | null
  elapsedMs: number
  activeSince: string | null
  observations: Observation[]
  debrief: SessionDebrief | null
}

interface Feedback {
  id: string
  sessionId: string
  headline: string
  businessImpact: string
  suggestedImprovement: string
  capabilityIds: string[]
  observationIds: string[]
  createdAt: string
}

interface ExploreData {
  releases: Release[]
  sessions: ExplorationSession[]
  feedback: Feedback[]
}

const warningTitle = '⚠️ Mission Review Required'
const warningBody = 'A linked capability has changed. Review this Mission before adding it to a Release or starting a new Exploration Session. Past and active sessions remain unchanged.'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isExploreData(value: unknown): value is ExploreData {
  return isRecord(value) &&
    Array.isArray(value.releases) &&
    value.releases.every((release) => isRecord(release) &&
      typeof release.id === 'string' && typeof release.name === 'string' &&
      typeof release.startDate === 'string' && typeof release.endDate === 'string' &&
      Array.isArray(release.missionRefs) && release.missionRefs.every((ref: unknown) =>
        isRecord(ref) && typeof ref.productId === 'string' && typeof ref.missionId === 'string')) &&
    Array.isArray(value.sessions) &&
    value.sessions.every((session) => isRecord(session) &&
      typeof session.id === 'string' && typeof session.productId === 'string' &&
      typeof session.missionId === 'string' &&
      (typeof session.releaseIdSnapshot === 'string' || session.releaseIdSnapshot === null) &&
      (typeof session.releaseNameSnapshot === 'string' || session.releaseNameSnapshot === null) &&
      isRecord(session.charterSnapshot) && typeof session.charterSnapshot.title === 'string' &&
      typeof session.charterSnapshot.question === 'string' && typeof session.charterSnapshot.notes === 'string' &&
      Array.isArray(session.charterSnapshot.capabilities) &&
      session.charterSnapshot.capabilities.every((capability: unknown) => isRecord(capability) &&
        typeof capability.id === 'string' && typeof capability.name === 'string' &&
        typeof capability.description === 'string') &&
      ['InProgress', 'Paused', 'Ended', 'Reviewed'].includes(String(session.status)) &&
      typeof session.startedAt === 'string' &&
      (typeof session.endedAt === 'string' || session.endedAt === null) &&
      typeof session.elapsedMs === 'number' &&
      (typeof session.activeSince === 'string' || session.activeSince === null) &&
      Array.isArray(session.observations) &&
      session.observations.every((observation: unknown) => isRecord(observation) &&
        typeof observation.id === 'string' && typeof observation.narrative === 'string' &&
        typeof observation.unexpected === 'boolean' &&
        Array.isArray(observation.capabilityIds) &&
        observation.capabilityIds.every((id: unknown) => typeof id === 'string') &&
        typeof observation.createdAt === 'string') &&
      (session.debrief === null || (isRecord(session.debrief) &&
        isRecord(session.debrief.fields) &&
        typeof session.debrief.fields.whatExplored === 'string' &&
        typeof session.debrief.fields.whatHappened === 'string' &&
        typeof session.debrief.fields.whatOthersKnow === 'string' &&
        typeof session.debrief.fields.businessMeaning === 'string' &&
        typeof session.debrief.fields.nextSteps === 'string' &&
        typeof session.debrief.savedAt === 'string'))) &&
    Array.isArray(value.feedback) &&
    value.feedback.every((feedback) => isRecord(feedback) &&
      typeof feedback.id === 'string' && typeof feedback.sessionId === 'string' &&
      typeof feedback.headline === 'string' && typeof feedback.businessImpact === 'string' &&
      typeof feedback.suggestedImprovement === 'string' &&
      Array.isArray(feedback.capabilityIds) && feedback.capabilityIds.every((id: unknown) => typeof id === 'string') &&
      Array.isArray(feedback.observationIds) && feedback.observationIds.every((id: unknown) => typeof id === 'string') &&
      typeof feedback.createdAt === 'string')
}

function useExploreData(products: ExploreProduct[]) {
  const [data, setData] = useState<ExploreData>({ releases: [], sessions: [], feedback: [] })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [ready, setReady] = useState(false)
  const rowVersion = useRef('')
  const pendingWrites = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    let active = true
    rowVersion.current = ''
    setLoading(true)
    setReady(false)
    void apiRequest('/api/explore').then(async (response) => {
      if (!response.ok) throw new Error(await readApiError(response, 'Unable to load Explore data.'))
      const result: unknown = await response.json()
      if (!isRecord(result) || !isExploreData(result.data) ||
        (typeof result.rowVersion !== 'string' && typeof result.rowVersion !== 'number')) {
        throw new Error('The Explore service returned an invalid workspace.')
      }
      if (active) {
        rowVersion.current = String(result.rowVersion)
        setData(result.data)
        setError('')
        setReady(true)
        setLoading(false)
      }
    }).catch((loadError: unknown) => {
      if (active) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load Explore data.')
        setLoading(false)
      }
    })
    return () => { active = false }
  }, [products])

  const save = async (next: ExploreData): Promise<boolean> => {
    const request = pendingWrites.current.then(async () => {
      if (!rowVersion.current) throw new Error('Explore data is still loading. Try again shortly.')
      const response = await apiRequest('/api/explore', { method: 'PUT' }, {
        data: next,
        rowVersion: rowVersion.current
      })
      if (!response.ok) throw new Error(await readApiError(response, 'Unable to save Explore data.'))
      const result: unknown = await response.json()
      if (!isRecord(result) || !isExploreData(result.data) ||
        (typeof result.rowVersion !== 'string' && typeof result.rowVersion !== 'number')) {
        throw new Error('The Explore service returned an invalid saved workspace.')
      }
      rowVersion.current = String(result.rowVersion)
      setData(result.data)
    })
    pendingWrites.current = request.then(() => undefined, () => undefined)
    setError('')
    try {
      await request
      return true
    } catch (saveError: unknown) {
      console.error('Unable to save Explore data:', saveError)
      setError(saveError instanceof Error ? saveError.message : 'Unable to save Explore data.')
      return false
    }
  }
  return { data, save, error, loading, ready }
}

function createId(): string {
  return crypto.randomUUID()
}

function buttonClass(primary = false): string {
  return primary
    ? 'rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50'
    : 'rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'
}

function inputClass(): string {
  return 'mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-900 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100'
}

function selectClass(): string {
  return 'mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100'
}

function ErrorMessage({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{children}</p>
}

function Modal({
  title,
  description,
  onClose,
  children,
  wide = false
}: {
  title: string
  description: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  const titleId = `explore-dialog-${title.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/45 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby={titleId} className={`max-h-[92vh] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl ${wide ? 'max-w-4xl' : 'max-w-xl'}`}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div>
            <h2 id={titleId} className="text-xl font-bold text-slate-900">{title}</h2>
            <p className="mt-1 text-sm leading-5 text-slate-600">{description}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">×</button>
        </div>
        {children}
      </section>
    </div>
  )
}

function StatusBadge({ children, warning = false }: { children: ReactNode; warning?: boolean }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${warning ? 'bg-amber-100 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}>{children}</span>
}

function formatDate(value: string | null): string {
  if (!value) return 'Not ended'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

function formatElapsed(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000))
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainder = seconds % 60
  return [hours, minutes, remainder].map((part) => String(part).padStart(2, '0')).join(':')
}

function productFor(products: ExploreProduct[], productId: string): ExploreProduct | undefined {
  return products.find((product) => product.id === productId)
}

function missionFor(products: ExploreProduct[], ref: MissionReference): { product: ExploreProduct; mission: Mission; plan: PlanWorkspaceData } | null {
  const product = productFor(products, ref.productId)
  if (!product) return null
  const plan = loadPlanningData(product)
  const mission = plan.missions.find((item) => item.id === ref.missionId)
  return mission ? { product, mission, plan } : null
}

function capabilityNames(mission: Mission, capabilities: MapCapability[]): string[] {
  return capabilities.filter((capability) => mission.capabilityIds.includes(capability.id)).map((capability) => capability.name)
}

function deriveReleaseContext(release: Release, products: ExploreProduct[]): string[] {
  return [...new Set(release.missionRefs.map((ref) => productFor(products, ref.productId)?.name).filter((name): name is string => Boolean(name)))]
}

export function ExploreHome({
  products,
  onNavigate,
  onCreateRelease
}: {
  products: ExploreProduct[]
  onNavigate: (page: ExplorePageId) => void
  onCreateRelease: () => void
}) {
  const { data, error, loading, ready } = useExploreData(products)
  const activeSessions = data.sessions.filter((session) => session.status === 'InProgress' || session.status === 'Paused')
  const recentSessions = [...data.sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 3)
  const links: { page: ExplorePageId; title: string; description: string; count: string }[] = [
    { page: 'releases', title: 'Releases', description: 'Group missions into an exploration plan with a clear time window.', count: `${data.releases.length} releases` },
    { page: 'mission-queue', title: 'Mission Queue', description: 'Choose a release, review its missions, and start an exploration.', count: `${data.releases.reduce((count, release) => count + release.missionRefs.length, 0)} assigned missions` },
    { page: 'sessions', title: 'Exploration Sessions', description: 'Capture what happened while exploring a mission.', count: `${activeSessions.length} active or paused` },
    { page: 'debriefs', title: 'Debriefs', description: 'Review observations, record feedback, and capture what was learned.', count: `${data.sessions.filter((session) => session.status === 'Ended' || session.status === 'Reviewed').length} sessions to review` }
  ]
  if (loading) return <p className="rounded-xl bg-white p-6 text-sm text-slate-600">Loading Explore workspace…</p>
  if (!ready) return <ErrorMessage>{error || 'Unable to load Explore workspace.'}</ErrorMessage>
  return (
    <>
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Explore</p>
          <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-[42px]">Discover through experience</h1>
          <p className="mt-2 max-w-3xl text-base leading-6 text-slate-600">Choose a mission, try realistic workflows, and capture what you discover without losing the context of your exploration.</p>
        </div>
        <button
          type="button"
          onClick={onCreateRelease}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-[18px] w-[18px]">
            <path strokeLinecap="round" d="M12 5v14M5 12h14" />
          </svg>
          Create New Release
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {links.map((link) => (
          <button key={link.page} type="button" onClick={() => onNavigate(link.page)} className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
            <p className="text-xs font-bold uppercase tracking-wide text-blue-700">{link.count}</p>
            <h2 className="mt-3 text-lg font-bold text-slate-900">{link.title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{link.description}</p>
            <span className="mt-4 inline-block text-sm font-semibold text-blue-700">Open {link.title} →</span>
          </button>
        ))}
      </div>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Recent exploration</h2>
            <p className="mt-1 text-sm text-slate-600">Continue active work or revisit an earlier session.</p>
          </div>
          <button type="button" onClick={() => onNavigate('sessions')} className={buttonClass()}>View Sessions</button>
        </div>
        {recentSessions.length ? (
          <ul className="divide-y divide-slate-100">
            {recentSessions.map((session) => {
              const product = productFor(products, session.productId)
              return (
                <li key={session.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{session.charterSnapshot.title}</p>
                    <p className="mt-1 text-sm text-slate-500">{product?.name ?? 'Product'} · {formatDate(session.startedAt)}</p>
                  </div>
                  <StatusBadge warning={session.status === 'Paused' || session.status === 'InProgress'}>{session.status === 'InProgress' ? 'In Progress' : session.status}</StatusBadge>
                </li>
              )
            })}
          </ul>
        ) : <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No exploration sessions yet. Open the Mission Queue to get started.</p>}
      </section>
    </>
  )
}

function ReleaseEditor({
  initial,
  onClose,
  onSave
}: {
  initial?: Release
  onClose: () => void
  onSave: (release: Release) => Promise<boolean>
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [startDate, setStartDate] = useState(initial?.startDate ?? '')
  const [endDate, setEndDate] = useState(initial?.endDate ?? '')
  const [error, setError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim() || !startDate || !endDate) {
      setError('Enter a release name, start date, and end date.')
      return
    }
    if (endDate < startDate) {
      setError('The end date must be on or after the start date.')
      return
    }
    const saved = await onSave({
      id: initial?.id ?? createId(),
      name: name.trim(),
      startDate,
      endDate,
      missionRefs: initial?.missionRefs ?? []
    })
    if (!saved) setError("We couldn't save this Release. Your changes are still available.")
  }

  return (
    <Modal title={initial ? 'Edit Release' : 'Create Release'} description="Set a name and a valid time window. You can add missions later." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 p-6">
        <label className="block text-sm font-semibold text-slate-700">
          Release name
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={255} required className={inputClass()} placeholder="e.g. Warehouse Readiness - Q1 2027" />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold text-slate-700">
            Start date
            <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required className={inputClass()} />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            End date
            <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} required className={inputClass()} />
          </label>
        </div>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={buttonClass()}>Cancel</button>
          <button type="submit" className={buttonClass(true)}>{initial ? 'Save Release' : 'Create Release'}</button>
        </div>
      </form>
    </Modal>
  )
}

function MissionReviewDialog({
  product,
  mission,
  plan,
  sessions,
  releases,
  onClose,
  onSave
}: {
  product: ExploreProduct
  mission: Mission
  plan: PlanWorkspaceData
  sessions: ExplorationSession[]
  releases: Release[]
  onClose: () => void
  onSave: (mission: Mission) => Promise<boolean>
}) {
  const [question, setQuestion] = useState(mission.question)
  const [capabilityIds, setCapabilityIds] = useState(mission.capabilityIds)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const release = releases.find((item) => item.missionRefs.some((ref) => ref.productId === product.id && ref.missionId === mission.id))
  const previousSession = [...sessions]
    .filter((session) => session.productId === product.id && session.missionId === mission.id)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
  const previousCapabilities = previousSession?.charterSnapshot.capabilities ?? []
  const currentCapabilities = plan.capabilities.filter((capability) => capabilityIds.includes(capability.id) && capability.active)
  const previousNames = new Set(previousCapabilities.map((capability) => capability.name))
  const currentNames = new Set(currentCapabilities.map((capability) => capability.name))
  const changes = [
    ...[...currentNames].filter((name) => !previousNames.has(name)).map((name) => `Added: ${name}`),
    ...[...previousNames].filter((name) => !currentNames.has(name)).map((name) => `Removed: ${name}`)
  ]

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!confirmed) {
      setError('Confirm that this mission still reflects what you want to explore.')
      return
    }
    if (!question.trim()) {
      setError('Enter an exploration question.')
      return
    }
    if (mission.status === 'Active' && currentCapabilities.length === 0) {
      setError('Link at least one active capability before keeping this mission active.')
      return
    }
    const saved = await onSave({
      ...mission,
      question: question.trim(),
      capabilityIds: currentCapabilities.map((capability) => capability.id),
      reviewRequired: false
    })
    if (!saved) setError("We couldn't save your changes. Your edits are still available.")
  }

  return (
    <Modal title="Review Your Mission" description="Make sure this Mission still reflects what you want to explore." onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-xl bg-slate-50 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Mission</h3>
            <p className="mt-2 font-semibold text-slate-900">{mission.title}</p>
            <p className="mt-2 text-sm text-slate-600">Current Release: {release?.name ?? 'Not assigned'}</p>
          </section>
          <section className="rounded-xl bg-slate-50 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Related Exploration History</h3>
            <p className="mt-2 text-sm text-slate-700">{sessions.filter((session) => session.productId === product.id && session.missionId === mission.id).length} session(s). Historical session snapshots remain unchanged.</p>
          </section>
        </div>
        <label className="block text-sm font-semibold text-slate-700">
          Exploration question
          <textarea value={question} onChange={(event) => setQuestion(event.target.value)} rows={3} className={inputClass()} />
        </label>
        <section>
          <h3 className="text-sm font-semibold text-slate-800">Previous Capability Information</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {previousCapabilities.length
              ? previousCapabilities.map((capability) => <span key={capability.id} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs text-slate-700">{capability.name}</span>)
              : <p className="text-sm text-slate-500">No prior session snapshot is available.</p>}
          </div>
        </section>
        <section>
          <h3 className="text-sm font-semibold text-slate-800">Current Capability Information</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {plan.capabilities.filter((capability) => capability.active).map((capability) => (
              <label key={capability.id} className="flex items-start gap-2 rounded-lg border border-slate-200 p-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={capabilityIds.includes(capability.id)}
                  onChange={(event) => setCapabilityIds(event.target.checked
                    ? [...capabilityIds, capability.id]
                    : capabilityIds.filter((id) => id !== capability.id))}
                  className="mt-0.5 accent-blue-600"
                />
                <span><strong className="block text-slate-800">{capability.name}</strong>{capability.description}</span>
              </label>
            ))}
          </div>
        </section>
        <section className="rounded-xl border border-slate-200 p-4">
          <h3 className="text-sm font-semibold text-slate-800">Summary of Changes</h3>
          {changes.length
            ? <ul className="mt-2 list-inside list-disc text-sm text-slate-600">{changes.map((change) => <li key={change}>{change}</li>)}</ul>
            : <p className="mt-2 text-sm text-slate-600">No capability names changed since the latest session snapshot. Confirm the current mission scope to continue.</p>}
        </section>
        <label className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-slate-800">
          <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-0.5 accent-blue-600" />
          <span>Confirm this Mission remains relevant to the current product capabilities.</span>
        </label>
        <p className="text-xs leading-5 text-slate-500">Completing this review does not change past or active session observations.</p>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={buttonClass()}>Cancel</button>
          <button type="submit" className={buttonClass(true)}>Complete Mission Review</button>
        </div>
      </form>
    </Modal>
  )
}

function ReleaseMissionPicker({
  release,
  products,
  data,
  saveData,
  onClose
}: {
  release: Release
  products: ExploreProduct[]
  data: ExploreData
  saveData: (next: ExploreData) => Promise<boolean>
  onClose: () => void
}) {
  const [step, setStep] = useState(1)
  const [productId, setProductId] = useState(products[0]?.id ?? '')
  const [componentId, setComponentId] = useState('')
  const [attributeId, setAttributeId] = useState('')
  const [capabilityId, setCapabilityId] = useState('')
  const [missionIds, setMissionIds] = useState<string[]>([])
  const [reviewMission, setReviewMission] = useState<Mission | null>(null)
  const [reassignmentRefs, setReassignmentRefs] = useState<MissionReference[] | null>(null)
  const [error, setError] = useState('')
  const [planRevision, setPlanRevision] = useState(0)
  const product = products.find((item) => item.id === productId)
  const plan = product ? loadPlanningData(product) : null
  void planRevision
  const attributes = plan?.attributes.filter((item) => item.active) ?? []
  const components = plan?.components.filter((item) => item.active) ?? []
  const capabilities = plan?.capabilities.filter((capability) =>
    capability.active && capability.connections.some((connection) =>
      connection.componentId === componentId && connection.attributeId === attributeId
    )
  ) ?? []
  const selectedCapability = capabilities.find((capability) => capability.id === capabilityId) ?? null
  const associatedMissions = plan?.missions.filter((mission) =>
    mission.status !== 'Archived' && Boolean(selectedCapability?.id) &&
    mission.capabilityIds.includes(selectedCapability?.id ?? '')
  ) ?? []
  const selectedMissions = associatedMissions.filter((mission) => missionIds.includes(mission.id))
  const blockedMissions = selectedMissions.filter((mission) => mission.reviewRequired)
  const previousReleaseFor = (mission: Mission) => data.releases.find((item) =>
    item.id !== release.id && item.missionRefs.some((ref) => ref.productId === productId && ref.missionId === mission.id)
  )

  const goNext = () => {
    if (step === 1 && !product) {
      setError('Select a product to continue.')
      return
    }
    if (step === 2 && (!componentId || !attributeId || !capabilityId)) {
      setError('Select a product area, priority, and capability from the ACC map.')
      return
    }
    if (step === 3 && !missionIds.length) {
      setError('Select at least one associated Mission.')
      return
    }
    setError('')
    setStep(Math.min(4, step + 1))
  }

  const assignMissions = async (confirmedReassignment: boolean) => {
    if (!product || !selectedMissions.length) return
    if (blockedMissions.length) {
      setReviewMission(blockedMissions[0])
      return
    }
    const needingReassignment = selectedMissions
      .filter((mission) => previousReleaseFor(mission))
      .map((mission) => ({ productId, missionId: mission.id }))
    if (needingReassignment.length && !confirmedReassignment) {
      setReassignmentRefs(needingReassignment)
      return
    }
    const selectedRefs = selectedMissions.map((mission) => ({ productId, missionId: mission.id }))
    const refsKey = (ref: MissionReference) => `${ref.productId}:${ref.missionId}`
    const selectedKeys = new Set(selectedRefs.map(refsKey))
    const next: ExploreData = {
      ...data,
      releases: data.releases.map((item) => {
        const remaining = item.missionRefs.filter((ref) => !selectedKeys.has(refsKey(ref)))
        return item.id === release.id
          ? { ...item, missionRefs: [...remaining, ...selectedRefs] }
          : { ...item, missionRefs: remaining }
      })
    }
    if (await saveData(next)) {
      try {
        await loadPlanningWorkspace(product.id)
        onClose()
      } catch (refreshError) {
        setError(refreshError instanceof Error
          ? `Missions were assigned, but the Plan workspace could not be refreshed: ${refreshError.message}`
          : 'Missions were assigned, but the Plan workspace could not be refreshed.')
      }
    } else setError('Unable to assign Missions to this Release. Review the error and try again.')
  }

  const saveReviewedMission = async (mission: Mission) => {
    if (!product || !plan) return false
    try {
      await savePlanningData(product, {
        ...plan,
        missions: plan.missions.map((item) => item.id === mission.id ? mission : item)
      })
      setPlanRevision((revision) => revision + 1)
      setReviewMission(null)
      setError('')
      return true
    } catch (saveError) {
      console.error('Unable to save the reviewed mission:', saveError)
      setError("We couldn't save your changes. Your edits are still available.")
      return false
    }
  }

  return (
    <>
      <Modal title="Add Missions to Release" description={`Step ${step} of 4 · ${release.name}`} onClose={onClose} wide>
        <div className="space-y-5 p-6">
          <div className="flex flex-wrap gap-2" aria-label="Mission selection steps">
            {['Product', 'ACC Matrix', 'Missions', 'Review'].map((label, index) => (
              <span key={label} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${step === index + 1 ? 'bg-blue-100 text-blue-900' : 'bg-slate-100 text-slate-500'}`}>{index + 1}. {label}</span>
            ))}
          </div>
          {step === 1 && (
            <label className="block max-w-lg text-sm font-semibold text-slate-700">
              Select Product
              <select value={productId} onChange={(event) => {
                setProductId(event.target.value)
                setComponentId('')
                setAttributeId('')
                setCapabilityId('')
                setMissionIds([])
              }} className={selectClass()}>
                <option value="">Choose a product</option>
                {products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
          )}
          {step === 2 && plan && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">Select an intersection in the Product ACC Matrix, then choose its capability.</p>
              {attributes.length && components.length ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead><tr className="bg-slate-50"><th className="p-3 text-left">Product areas / priorities</th>{attributes.map((attribute) => <th key={attribute.id} className="p-3">{attribute.name}</th>)}</tr></thead>
                    <tbody>
                      {components.map((component) => (
                        <tr key={component.id} className="border-t border-slate-200">
                          <th className="p-3 text-left">{component.name}</th>
                          {attributes.map((attribute) => {
                            const count = plan.capabilities.filter((capability) => capability.active && capability.connections.some((connection) =>
                              connection.componentId === component.id && connection.attributeId === attribute.id
                            )).length
                            const selected = componentId === component.id && attributeId === attribute.id
                            return (
                              <td key={attribute.id} className="p-2 text-center">
                                <button type="button" aria-pressed={selected} onClick={() => {
                                  setComponentId(component.id)
                                  setAttributeId(attribute.id)
                                  setCapabilityId('')
                                  setMissionIds([])
                                }} className={`h-10 w-full rounded-lg font-bold ${selected ? 'bg-blue-600 text-white' : count ? 'bg-blue-50 text-blue-800 hover:bg-blue-100' : 'text-slate-400 hover:bg-slate-50'}`}>
                                  {count || '—'}
                                </button>
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">This product needs active attributes and components before missions can be selected through the ACC Matrix.</p>}
              {componentId && attributeId && (
                <section>
                  <h3 className="font-semibold text-slate-900">Capabilities in this intersection</h3>
                  {capabilities.length ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {capabilities.map((capability) => (
                        <button key={capability.id} type="button" aria-pressed={capabilityId === capability.id} onClick={() => {
                          setCapabilityId(capability.id)
                          setMissionIds([])
                        }} className={`rounded-lg border px-3 py-2 text-sm font-medium ${capabilityId === capability.id ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-slate-200 hover:border-blue-300'}`}>
                          {capability.name}
                        </button>
                      ))}
                    </div>
                  ) : <p className="mt-2 text-sm text-slate-500">No capabilities are mapped to this intersection.</p>}
                </section>
              )}
            </div>
          )}
          {step === 3 && (
            <section>
              <h3 className="font-semibold text-slate-900">{selectedCapability?.name ?? 'Associated Missions'}</h3>
              {associatedMissions.length ? (
                <div className="mt-3 space-y-2">
                  {associatedMissions.map((mission) => (
                    <label key={mission.id} className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
                      <input type="checkbox" checked={missionIds.includes(mission.id)} onChange={(event) => setMissionIds(event.target.checked
                        ? [...missionIds, mission.id]
                        : missionIds.filter((id) => id !== mission.id))} className="mt-1 accent-blue-600" />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">{mission.title}
                          {mission.reviewRequired && <StatusBadge warning>Review Required</StatusBadge>}
                        </span>
                        <span className="mt-1 block text-sm leading-5 text-slate-600">{mission.question}</span>
                        {mission.reviewRequired && <span className="mt-2 block text-sm text-amber-900">{warningBody}</span>}
                      </span>
                    </label>
                  ))}
                </div>
              ) : <p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No Missions found for this Product.</p>}
            </section>
          )}
          {step === 4 && (
            <section>
              <h3 className="font-semibold text-slate-900">Review selected Missions</h3>
              {selectedMissions.length ? (
                <ul className="mt-3 space-y-3">
                  {selectedMissions.map((mission) => {
                    const previousRelease = previousReleaseFor(mission)
                    return (
                      <li key={mission.id} className="rounded-xl border border-slate-200 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="font-semibold text-slate-900">{mission.title}</h4>
                          {mission.reviewRequired ? <StatusBadge warning>Review Required</StatusBadge> : <StatusBadge>{mission.status}</StatusBadge>}
                        </div>
                        <p className="mt-2 text-sm text-slate-600">{mission.question}</p>
                        {previousRelease && <p className="mt-2 text-sm text-amber-900">Currently assigned to {previousRelease.name}; reassignment confirmation is required.</p>}
                        {mission.reviewRequired && (
                          <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
                            <strong className="text-sm text-amber-950">{warningTitle}</strong>
                            <p className="mt-1 text-sm leading-5 text-amber-900">{warningBody}</p>
                            <button type="button" onClick={() => setReviewMission(mission)} className="mt-2 text-sm font-semibold text-amber-950 underline">Review Mission</button>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              ) : <p className="mt-3 text-sm text-slate-600">Return to the previous step and select at least one Mission.</p>}
            </section>
          )}
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div className="flex justify-between gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => { setError(''); setStep(Math.max(1, step - 1)) }} disabled={step === 1} className={buttonClass()}>Back</button>
            {step < 4
              ? <button type="button" onClick={goNext} className={buttonClass(true)}>Continue</button>
              : <button type="button" onClick={() => assignMissions(false)} disabled={!selectedMissions.length || blockedMissions.length > 0} className={buttonClass(true)}>Confirm Assignment</button>}
          </div>
        </div>
      </Modal>
      {reviewMission && product && plan && (
        <MissionReviewDialog
          product={product}
          mission={reviewMission}
          plan={loadPlanningData(product)}
          sessions={data.sessions}
          releases={data.releases}
          onClose={() => setReviewMission(null)}
          onSave={(mission) => saveReviewedMission(mission)}
        />
      )}
      {reassignmentRefs && (
        <Modal title="Reassign Missions?" description="A Mission belongs to one Release at a time." onClose={() => setReassignmentRefs(null)}>
          <div className="space-y-4 p-6">
            <p className="text-sm leading-6 text-slate-700">
              {reassignmentRefs.map((ref) => {
                const mission = missionFor(products, ref)
                const previous = mission && data.releases.find((item) => item.id !== release.id && item.missionRefs.some((itemRef) => itemRef.productId === ref.productId && itemRef.missionId === ref.missionId))
                return mission ? `${mission.mission.title} (from ${previous?.name ?? 'another Release'})` : null
              }).filter(Boolean).join(', ')} will move to {release.name}.
            </p>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setReassignmentRefs(null)} className={buttonClass()}>Cancel</button>
              <button type="button" onClick={() => { setReassignmentRefs(null); void assignMissions(true) }} className={buttonClass(true)}>Confirm Reassignment</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

export function ReleasesView({
  products,
  onNavigate,
  createReleaseRequested,
  onCreateReleaseRequestHandled
}: {
  products: ExploreProduct[]
  onNavigate: (page: ExplorePageId) => void
  createReleaseRequested: boolean
  onCreateReleaseRequestHandled: () => void
}) {
  const { data, save, error, loading, ready } = useExploreData(products)
  const [selectedReleaseId, setSelectedReleaseId] = useState<string | null>(null)
  const [editor, setEditor] = useState<Release | null | undefined>(undefined)
  const [addingMissions, setAddingMissions] = useState(false)
  const [refreshError, setRefreshError] = useState('')
  const selectedRelease = data.releases.find((release) => release.id === selectedReleaseId) ?? null

  useEffect(() => {
    if (!createReleaseRequested) return
    setSelectedReleaseId(null)
    setEditor(null)
    onCreateReleaseRequestHandled()
  }, [createReleaseRequested, onCreateReleaseRequestHandled])

  useEffect(() => {
    if (selectedReleaseId && !data.releases.some((release) => release.id === selectedReleaseId)) {
      setSelectedReleaseId(null)
    }
  }, [data.releases, selectedReleaseId])

  const saveRelease = async (release: Release) => {
    if (!await save({ ...data, releases: data.releases.some((item) => item.id === release.id)
      ? data.releases.map((item) => item.id === release.id ? release : item)
      : [...data.releases, release] })) return false
    setEditor(undefined)
    setSelectedReleaseId(release.id)
    return true
  }

  const removeMission = async (release: Release, ref: MissionReference) => {
    if (!await save({
      ...data,
      releases: data.releases.map((item) => item.id === release.id
        ? { ...item, missionRefs: item.missionRefs.filter((missionRef) => missionRef.productId !== ref.productId || missionRef.missionId !== ref.missionId) }
        : item)
    })) return
    const product = productFor(products, ref.productId)
    if (!product) return
    try {
      await loadPlanningWorkspace(product.id)
      setRefreshError('')
    } catch (refreshFailure) {
      setRefreshError(refreshFailure instanceof Error
        ? `Mission removed from the Release, but the Plan workspace could not be refreshed: ${refreshFailure.message}`
        : 'Mission removed from the Release, but the Plan workspace could not be refreshed.')
    }
  }

  if (loading) return <p className="rounded-xl bg-white p-6 text-sm text-slate-600">Loading Explore workspace…</p>
  if (!ready) return <ErrorMessage>{error || 'Unable to load Explore workspace.'}</ErrorMessage>

  return (
    <>
      <div className="mb-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Explore</p>
          <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-[42px]">{selectedRelease ? selectedRelease.name : 'Releases'}</h1>
          <p className="mt-2 max-w-3xl text-base leading-6 text-slate-600">{selectedRelease ? 'Open the release plan, review its missions, and explore the product context derived through those missions.' : 'Group one or more missions into a time-bounded exploration plan.'}</p>
        </div>
        {selectedRelease
          ? <button type="button" onClick={() => setSelectedReleaseId(null)} className={buttonClass()}>← All Releases</button>
          : <button type="button" onClick={() => setEditor(null)} className={buttonClass(true)}>+ Create Release</button>}
      </div>
      {selectedRelease ? (
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Release window</p>
                <p className="mt-2 text-lg font-semibold text-slate-900">{selectedRelease.startDate} - {selectedRelease.endDate}</p>
                <p className="mt-2 text-sm text-slate-600">Product context: {deriveReleaseContext(selectedRelease, products).join(', ') || 'Derived when missions are added'}</p>
                <p className="mt-1 text-sm text-slate-600">{selectedRelease.missionRefs.length} mission(s)</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setEditor(selectedRelease)} className={buttonClass()}>Edit Release</button>
                <button type="button" onClick={() => setAddingMissions(true)} className={buttonClass(true)}>+ Add Missions</button>
              </div>
            </div>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Missions in this Release</h2>
            {selectedRelease.missionRefs.length ? (
              <div className="mt-4 space-y-3">
                {selectedRelease.missionRefs.map((ref) => {
                  const match = missionFor(products, ref)
                  if (!match) return null
                  return (
                    <article key={`${ref.productId}:${ref.missionId}`} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-semibold text-slate-900">{match.mission.title}</p>
                        <p className="mt-1 text-sm leading-5 text-slate-600">{match.mission.question}</p>
                        <p className="mt-2 text-xs font-medium text-blue-800">{match.product.name} · {capabilityNames(match.mission, match.plan.capabilities).join(', ')}</p>
                        {match.mission.reviewRequired && <p className="mt-2 text-sm text-amber-900">{warningBody}</p>}
                      </div>
                      <div className="flex shrink-0 gap-2">
                        {match.mission.reviewRequired && <button type="button" onClick={() => onNavigate('mission-queue')} className="text-sm font-semibold text-amber-900 underline">Review Mission</button>}
                        <button type="button" onClick={() => { void removeMission(selectedRelease, ref) }} className="text-sm font-semibold text-slate-600 hover:text-red-700">Remove</button>
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center">
                <h3 className="font-semibold text-slate-900">This Release is still a draft</h3>
                <p className="mt-1 text-sm text-slate-600">Add Missions from a product's ACC Matrix when you are ready.</p>
                <button type="button" onClick={() => setAddingMissions(true)} className={`mt-4 ${buttonClass(true)}`}>Add Missions</button>
              </div>
            )}
          </section>
        </div>
      ) : data.releases.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.releases.map((release) => (
            <article key={release.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">{release.name}</h2>
                <StatusBadge>{release.missionRefs.length ? 'Planned' : 'Draft'}</StatusBadge>
              </div>
              <p className="mt-3 text-sm text-slate-600">{release.startDate} - {release.endDate}</p>
              <p className="mt-2 text-sm text-slate-600">{release.missionRefs.length} mission(s)</p>
              <p className="mt-2 text-sm text-slate-600">Product context: {deriveReleaseContext(release, products).join(', ') || 'Not yet derived'}</p>
              <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setEditor(release)} className={buttonClass()}>Edit Release</button>
                <button type="button" onClick={() => setSelectedReleaseId(release.id)} className={buttonClass(true)}>Open Release</button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <h2 className="text-lg font-bold text-slate-900">No Releases yet</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">Create an empty draft Release now, then add Missions through a product's ACC Matrix.</p>
          <button type="button" onClick={() => setEditor(null)} className={`mt-5 ${buttonClass(true)}`}>Create Release</button>
        </section>
      )}
      {(error || refreshError) && <div className="mt-4"><ErrorMessage>{error || refreshError}</ErrorMessage></div>}
      {editor !== undefined && <ReleaseEditor initial={editor ?? undefined} onClose={() => setEditor(undefined)} onSave={saveRelease} />}
      {addingMissions && selectedRelease && (
        <ReleaseMissionPicker
          release={selectedRelease}
          products={products}
          data={data}
          saveData={save}
          onClose={() => setAddingMissions(false)}
        />
      )}
    </>
  )
}

function MissionDetailDialog({
  product,
  mission,
  plan,
  sessions,
  onClose,
  onStart,
  onReview
}: {
  product: ExploreProduct
  mission: Mission
  plan: PlanWorkspaceData
  sessions: ExplorationSession[]
  onClose: () => void
  onStart: () => void
  onReview: () => void
}) {
  const history = sessions.filter((session) => session.productId === product.id && session.missionId === mission.id)
  const linked = plan.capabilities.filter((capability) => mission.capabilityIds.includes(capability.id))
  const release = mission.releaseId
  return (
    <Modal title={mission.title} description="Mission charter and exploration history." onClose={onClose} wide>
      <div className="space-y-5 p-6">
        {mission.reviewRequired && (
          <section role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4">
            <h3 className="font-bold text-amber-950">{warningTitle}</h3>
            <p className="mt-1 text-sm leading-5 text-amber-900">{warningBody}</p>
            <button type="button" onClick={onReview} className="mt-3 text-sm font-semibold text-amber-950 underline">Review Mission</button>
          </section>
        )}
        <section>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Exploration Question</h3>
          <p className="mt-2 leading-6 text-slate-800">{mission.question}</p>
        </section>
        <section>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Linked Capabilities</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {linked.length ? linked.map((capability) => <span key={capability.id} className="rounded-full bg-blue-50 px-3 py-1.5 text-sm text-blue-800">{capability.name}</span>) : <p className="text-sm text-slate-500">No active capabilities are linked.</p>}
          </div>
        </section>
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-xl border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-900">Mission Notes</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{mission.notes || 'No Mission Notes have been added.'}</p>
          </section>
          <section className="rounded-xl border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-900">Session Debriefs</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">Debriefs are recorded as observations on an Exploration Session.</p>
          </section>
        </div>
        <section>
          <h3 className="font-semibold text-slate-900">Exploration History</h3>
          {history.length ? (
            <ul className="mt-2 space-y-2">
              {history.map((session) => <li key={session.id} className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm"><span>{formatDate(session.startedAt)}</span><StatusBadge warning={session.status === 'Paused' || session.status === 'InProgress'}>{session.status}</StatusBadge></li>)}
            </ul>
          ) : <p className="mt-2 text-sm text-slate-500">No exploration sessions have been recorded.</p>}
        </section>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={buttonClass()}>Close</button>
          <button type="button" disabled={mission.reviewRequired || mission.status !== 'Active' || !linked.length} onClick={onStart} className={buttonClass(true)}>Start Exploration Session</button>
        </div>
        {mission.reviewRequired && <p className="text-right text-xs text-amber-900">Complete Mission Review before starting a new session.</p>}
        {mission.status !== 'Active' && <p className="text-right text-xs text-slate-500">Only active Missions can start a new session.</p>}
        {!release && <span className="sr-only">This Mission is not assigned to a Release.</span>}
      </div>
    </Modal>
  )
}

export function MissionQueueView({
  products,
  onOpenSession
}: {
  products: ExploreProduct[]
  onOpenSession: (sessionId: string) => void
}) {
  const { data, save, error, loading, ready } = useExploreData(products)
  const [releaseId, setReleaseId] = useState(data.releases[0]?.id ?? '')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [selected, setSelected] = useState<{ product: ExploreProduct; mission: Mission; plan: PlanWorkspaceData } | null>(null)
  const [reviewTarget, setReviewTarget] = useState<{ product: ExploreProduct; mission: Mission } | null>(null)
  const [planRevision, setPlanRevision] = useState(0)
  const [startError, setStartError] = useState('')

  useEffect(() => {
    if (releaseId && !data.releases.some((release) => release.id === releaseId)) {
      setReleaseId(data.releases[0]?.id ?? '')
    } else if (!releaseId && data.releases.length) {
      setReleaseId(data.releases[0].id)
    }
  }, [data.releases, releaseId])

  const selectedRelease = data.releases.find((release) => release.id === releaseId)
  const refs = selectedRelease?.missionRefs ?? []
  const entries = refs.map((ref) => missionFor(products, ref)).filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
  const missions = useMemo(() => entries.filter(({ product, mission, plan }) => {
    const capabilities = capabilityNames(mission, plan.capabilities).join(' ')
    const text = `${mission.title} ${mission.question} ${capabilities} ${product.name}`.toLocaleLowerCase()
    return text.includes(query.trim().toLocaleLowerCase()) &&
      (statusFilter === 'All statuses' || mission.status === statusFilter || (statusFilter === 'Review Required' && mission.reviewRequired))
  }), [entries, query, statusFilter])
  void planRevision

  const startSession = async (product: ExploreProduct, mission: Mission) => {
    setStartError('')
    const plan = loadPlanningData(product)
    const currentMission = plan.missions.find((item) => item.id === mission.id)
    if (!currentMission) {
      setStartError('This Mission is no longer available. Refresh the Mission Queue and try again.')
      return
    }
    if (currentMission.reviewRequired) {
      setReviewTarget({ product, mission: currentMission })
      return
    }
    const currentCapabilities = plan.capabilities.filter((capability) =>
      capability.active && currentMission.capabilityIds.includes(capability.id)
    )
    if (currentMission.status !== 'Active' || !currentCapabilities.length) return
    const assignedRelease = data.releases.find((release) => release.missionRefs.some((ref) =>
      ref.productId === product.id && ref.missionId === currentMission.id
    ))
    const startedAt = new Date().toISOString()
    const session: ExplorationSession = {
      id: createId(),
      productId: product.id,
      missionId: currentMission.id,
      releaseIdSnapshot: assignedRelease?.id ?? null,
      releaseNameSnapshot: assignedRelease?.name ?? null,
      charterSnapshot: {
        title: currentMission.title,
        question: currentMission.question,
        notes: currentMission.notes,
        capabilities: currentCapabilities.map((capability) => ({
          id: capability.id,
          name: capability.name,
          description: capability.description
        }))
      },
      status: 'InProgress',
      startedAt,
      endedAt: null,
      elapsedMs: 0,
      activeSince: startedAt,
      observations: [],
      debrief: null
    }
    try {
      if (await save({ ...data, sessions: [...data.sessions, session] })) onOpenSession(session.id)
      else setStartError("We couldn't start the session. Your Mission history could not be saved.")
    } catch (saveError) {
      console.error('Unable to start an exploration session:', saveError)
      setStartError(saveError instanceof Error
        ? `Unable to start the exploration session: ${saveError.message}`
        : 'Unable to start the exploration session. Please try again.')
    }
  }

  const saveReviewedMission = async (product: ExploreProduct, mission: Mission) => {
    try {
      const plan = loadPlanningData(product)
      await savePlanningData(product, { ...plan, missions: plan.missions.map((item) => item.id === mission.id ? mission : item) })
      setPlanRevision((revision) => revision + 1)
      setReviewTarget(null)
      if (selected?.mission.id === mission.id) setSelected({ product, mission, plan: loadPlanningData(product) })
      return true
    } catch (saveError) {
      console.error('Unable to save the reviewed mission:', saveError)
      return false
    }
  }

  if (loading) return <p className="rounded-xl bg-white p-6 text-sm text-slate-600">Loading Explore workspace…</p>
  if (!ready) return <ErrorMessage>{error || 'Unable to load Explore workspace.'}</ErrorMessage>

  return (
    <>
      <div className="mb-6">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Explore</p>
        <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-[42px]">Mission Queue</h1>
        <p className="mt-2 max-w-3xl text-base leading-6 text-slate-600">Choose a Release, find a Mission, and start an exploration when its scope is ready.</p>
      </div>
      {data.releases.length ? (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(220px,360px)_minmax(200px,1fr)_200px]">
            <label className="text-sm font-semibold text-slate-700">
              Release
              <select value={releaseId} onChange={(event) => setReleaseId(event.target.value)} className={selectClass()}>
                {data.releases.map((release) => <option key={release.id} value={release.id}>{release.name}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Search Missions
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, question, capability, or product" className={inputClass()} />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Filter by status
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={selectClass()}>
                <option>All statuses</option>
                <option>Active</option>
                <option>Draft</option>
                <option>Archived</option>
                <option>Review Required</option>
              </select>
            </label>
          </div>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900">{selectedRelease?.name ?? 'Selected Release'}</h2>
              <p className="mt-1 text-sm text-slate-500">{selectedRelease?.startDate} - {selectedRelease?.endDate} · {missions.length} mission(s)</p>
            </div>
          </div>
          {missions.length ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {missions.map(({ product, mission, plan }) => {
                const caps = plan.capabilities.filter((capability) => mission.capabilityIds.includes(capability.id))
                const sessionCount = data.sessions.filter((session) => session.productId === product.id && session.missionId === mission.id).length
                return (
                  <article key={`${product.id}:${mission.id}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div><p className="text-xs font-bold uppercase tracking-wide text-blue-700">{product.name}</p><h2 className="mt-1 text-lg font-bold text-slate-900">{mission.title}</h2></div>
                      {mission.reviewRequired ? <StatusBadge warning>Review Required</StatusBadge> : <StatusBadge>{mission.status}</StatusBadge>}
                    </div>
                    {mission.reviewRequired && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-900">{warningBody}</p>}
                    <p className="mt-3 text-sm leading-6 text-slate-700">{mission.question}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {caps.map((capability) => <span key={capability.id} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">{capability.name}</span>)}
                    </div>
                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <p className="text-sm text-slate-500">{sessionCount} previous {sessionCount === 1 ? 'session' : 'sessions'}</p>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setSelected({ product, mission, plan })} className={buttonClass()}>Open Mission</button>
                        <button type="button" disabled={mission.status !== 'Active' || !caps.length || mission.reviewRequired} onClick={() => startSession(product, mission)} className={buttonClass(true)}>Start</button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <h2 className="text-lg font-bold text-slate-900">{refs.length ? 'No matching Missions' : 'No Missions found for this Product.'}</h2>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">{refs.length ? 'Adjust the search or status filter to see more Missions.' : 'Add Missions to this Release from a product ACC Matrix.'}</p>
            </section>
          )}
        </>
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <h2 className="text-lg font-bold text-slate-900">Create a Release to build your Mission Queue</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">A Release groups Missions into an exploration plan.</p>
        </section>
      )}
      {(startError || error) && <div className="mt-4"><ErrorMessage>{startError || error}</ErrorMessage></div>}
      {selected && (
        <MissionDetailDialog
          product={selected.product}
          mission={selected.mission}
          plan={selected.plan}
          sessions={data.sessions}
          onClose={() => setSelected(null)}
          onStart={() => startSession(selected.product, selected.mission)}
          onReview={() => setReviewTarget({ product: selected.product, mission: selected.mission })}
        />
      )}
      {reviewTarget && (
        <MissionReviewDialog
          product={reviewTarget.product}
          mission={reviewTarget.mission}
          plan={loadPlanningData(reviewTarget.product)}
          sessions={data.sessions}
          releases={data.releases}
          onClose={() => setReviewTarget(null)}
          onSave={(mission) => saveReviewedMission(reviewTarget.product, mission)}
        />
      )}
    </>
  )
}

function makeObservation(
  narrative: string,
  unexpected: boolean,
  capabilityIds: string[]
): Observation {
  return {
    id: createId(),
    narrative: narrative.trim(),
    unexpected,
    capabilityIds,
    createdAt: new Date().toISOString()
  }
}

function ExplorationReviewPanel({
  session,
  product,
  onContinue
}: {
  session: ExplorationSession
  product: ExploreProduct | undefined
  onContinue: () => void
}) {
  const unexpected = session.observations.filter((observation) => observation.unexpected)
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-blue-700">Exploration Review</p>
          <h2 className="mt-1 text-2xl font-bold text-slate-950">What did you discover?</h2>
        </div>
        <StatusBadge>{session.status}</StatusBadge>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <section className="rounded-xl bg-slate-50 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Release Context</h3>
          <p className="mt-2 font-semibold text-slate-900">{session.releaseNameSnapshot ?? 'No Release snapshot'}</p>
          <p className="mt-1 text-sm text-slate-600">{product?.name ?? 'Product'}</p>
        </section>
        <section className="rounded-xl bg-slate-50 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Session Timing</h3>
          <p className="mt-2 text-sm text-slate-700">Started {formatDate(session.startedAt)}</p>
          <p className="mt-1 text-sm text-slate-700">Ended {formatDate(session.endedAt)}</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">Elapsed {formatElapsed(session.elapsedMs)}</p>
        </section>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section>
          <h3 className="font-semibold text-slate-900">Mission Charter Snapshot</h3>
          <p className="mt-2 font-semibold text-slate-800">{session.charterSnapshot.title}</p>
          <p className="mt-1 text-sm leading-6 text-slate-600">{session.charterSnapshot.question}</p>
          <h4 className="mt-4 text-sm font-semibold text-slate-800">Original Capability Scope</h4>
          <ul className="mt-2 space-y-2">
            {session.charterSnapshot.capabilities.map((capability) => (
              <li key={capability.id} className="rounded-lg border border-slate-200 p-3">
                <p className="text-sm font-semibold text-slate-800">{capability.name}</p>
                <p className="mt-1 text-xs leading-5 text-slate-600">{capability.description}</p>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3 className="font-semibold text-slate-900">Recorded Observations</h3>
          {session.observations.length ? (
            <ul className="mt-2 space-y-2">
              {session.observations.map((observation) => (
                <li key={observation.id} className="rounded-lg border border-slate-200 p-3">
                  <p className="text-sm leading-6 text-slate-700">{observation.narrative}</p>
                  {observation.unexpected && <StatusBadge warning>Unexpected discovery</StatusBadge>}
                  <p className="mt-2 text-xs text-slate-500">{formatDate(observation.createdAt)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-slate-500">No observations were recorded.</p>}
          <h4 className="mt-4 text-sm font-semibold text-amber-900">Unexpected Discoveries</h4>
          <p className="mt-1 text-sm text-slate-600">{unexpected.length ? `${unexpected.length} unexpected discovery item(s) recorded.` : 'No unexpected discoveries were marked.'}</p>
        </section>
      </div>
      <div className="mt-5 rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-950">
        This review describes what happened; it does not automatically declare Capabilities validated or the Product ready.
      </div>
      <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
        <button type="button" onClick={onContinue} className={buttonClass(true)}>Continue to Debrief</button>
      </div>
    </section>
  )
}

export function ExplorationSessionsView({
  products,
  activeSessionId,
  onContinueToDebrief,
  onOpenQueue
}: {
  products: ExploreProduct[]
  activeSessionId: string | null
  onContinueToDebrief: (sessionId: string) => void
  onOpenQueue: () => void
}) {
  const { data, save, error, loading, ready } = useExploreData(products)
  const [selectedSessionId, setSelectedSessionId] = useState(
    activeSessionId ?? data.sessions.find((session) => session.status === 'InProgress' || session.status === 'Paused')?.id ?? data.sessions[0]?.id ?? ''
  )
  const [draft, setDraft] = useState('')
  const [taggedCapabilities, setTaggedCapabilities] = useState<string[]>([])
  const [unexpected, setUnexpected] = useState(false)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [localError, setLocalError] = useState('')
  const [clock, setClock] = useState(Date.now())
  const session = data.sessions.find((item) => item.id === selectedSessionId) ?? null
  const product = session ? productFor(products, session.productId) : undefined
  const linkedSessions = [...data.sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt))

  useEffect(() => {
    if (activeSessionId) setSelectedSessionId(activeSessionId)
  }, [activeSessionId])

  useEffect(() => {
    if (!activeSessionId && !selectedSessionId && data.sessions.length) {
      const next = [...data.sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
      setSelectedSessionId(next.id)
    }
  }, [activeSessionId, data.sessions, selectedSessionId])

  useEffect(() => {
    if (!session || session.status !== 'InProgress') return
    const timer = window.setInterval(() => setClock(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [session?.id, session?.status])

  useEffect(() => {
    setDraft('')
    setTaggedCapabilities([])
    setUnexpected(false)
    setLocalError('')
  }, [selectedSessionId])

  const elapsedMs = session
    ? session.elapsedMs + (session.activeSince ? Math.max(0, clock - Date.parse(session.activeSince)) : 0)
    : 0

  const persistSession = async (updated: ExplorationSession) => {
    const saved = await save({ ...data, sessions: data.sessions.map((item) => item.id === updated.id ? updated : item) })
    if (!saved) return false
    setLocalError('')
    return true
  }

  const saveObservation = async () => {
    if (!session || session.status !== 'InProgress') return false
    if (!draft.trim()) {
      setLocalError('Write an observation before saving.')
      return false
    }
    const observation = makeObservation(draft, unexpected, taggedCapabilities)
    if (!await persistSession({ ...session, observations: [...session.observations, observation] })) return false
    setDraft('')
    setTaggedCapabilities([])
    setUnexpected(false)
    return true
  }

  const changeSessionState = async (status: ExplorationSession['status']) => {
    if (!session) return
    const now = new Date().toISOString()
    const currentElapsed = session.elapsedMs + (session.activeSince ? Math.max(0, Date.now() - Date.parse(session.activeSince)) : 0)
    const updated: ExplorationSession = status === 'Paused'
      ? { ...session, status, elapsedMs: currentElapsed, activeSince: null }
      : { ...session, status, activeSince: now }
    await persistSession(updated)
  }

  const endSession = async (saveDraftBeforeEnding: boolean) => {
    if (!session) return
    let observations = session.observations
    if (saveDraftBeforeEnding && draft.trim()) {
      observations = [...observations, makeObservation(draft, unexpected, taggedCapabilities)]
    }
    const now = new Date().toISOString()
    const currentElapsed = session.elapsedMs + (session.activeSince ? Math.max(0, Date.now() - Date.parse(session.activeSince)) : 0)
    const updated: ExplorationSession = {
      ...session,
      status: 'Ended',
      endedAt: now,
      elapsedMs: currentElapsed,
      activeSince: null,
      observations
    }
    if (await persistSession(updated)) {
      setDraft('')
      setTaggedCapabilities([])
      setUnexpected(false)
      setConfirmEnd(false)
    }
  }

  const renderWorkspace = () => {
    if (!session) return null
    if (!product) return <ErrorMessage>The product for this session is no longer available.</ErrorMessage>
    if (session.status === 'Ended' || session.status === 'Reviewed') {
      return <ExplorationReviewPanel session={session} product={product} onContinue={() => onContinueToDebrief(session.id)} />
    }
    const canEdit = session.status === 'InProgress'
    return (
      <div className="grid gap-4 xl:grid-cols-[minmax(210px,0.8fr)_minmax(320px,1.3fr)_minmax(250px,0.9fr)]">
        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-blue-700">Mission Context</p>
          <h2 className="mt-2 text-lg font-bold text-slate-900">{session.charterSnapshot.title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-700">{session.charterSnapshot.question}</p>
          {session.releaseNameSnapshot && <p className="mt-4 text-xs font-semibold text-slate-500">Release: {session.releaseNameSnapshot}</p>}
          <div className="mt-4 border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-800">Mission Notes</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-5 text-slate-600">{session.charterSnapshot.notes || 'No Mission Notes.'}</p>
          </div>
          <div className="mt-4 border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-800">Capability Scope Snapshot</h3>
            <ul className="mt-2 space-y-2">
              {session.charterSnapshot.capabilities.map((capability) => (
                <li key={capability.id} className="rounded-lg bg-slate-50 p-3">
                  <p className="text-sm font-semibold text-slate-800">{capability.name}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">{capability.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-blue-700">Exploration Notebook</p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">What are you discovering?</h2>
            </div>
            <span className="rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-sm font-semibold text-slate-700">{formatElapsed(elapsedMs)}</span>
          </div>
          <div className="mt-4 rounded-xl bg-blue-50 p-4 text-sm leading-6 text-blue-950">
            <p>What did you try?</p>
            <p>What happened?</p>
            <p>Why does it matter?</p>
          </div>
          <label className="mt-4 block text-sm font-semibold text-slate-700">
            Observation
            <textarea
              value={draft}
              onChange={(event) => { setDraft(event.target.value); setLocalError('') }}
              disabled={!canEdit}
              rows={8}
              placeholder="Write what you tried, what happened, and why it matters..."
              className={`${inputClass()} min-h-48 resize-y`}
            />
          </label>
          <fieldset className="mt-4">
            <legend className="text-sm font-semibold text-slate-800">Tag Capabilities <span className="font-normal text-slate-500">(optional)</span></legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {session.charterSnapshot.capabilities.map((capability) => (
                <label key={capability.id} className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium ${taggedCapabilities.includes(capability.id) ? 'border-blue-300 bg-blue-50 text-blue-900' : 'border-slate-200 text-slate-700'}`}>
                  <input type="checkbox" disabled={!canEdit} checked={taggedCapabilities.includes(capability.id)} onChange={(event) => setTaggedCapabilities(event.target.checked
                    ? [...taggedCapabilities, capability.id]
                    : taggedCapabilities.filter((id) => id !== capability.id))} className="accent-blue-600" />
                  {capability.name}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="mt-4 flex items-center gap-2 text-sm font-medium text-slate-700">
            <input type="checkbox" disabled={!canEdit} checked={unexpected} onChange={(event) => setUnexpected(event.target.checked)} className="accent-amber-600" />
            Mark as an unexpected discovery
          </label>
          {(localError || error) && <div className="mt-4"><ErrorMessage>{localError || error}</ErrorMessage></div>}
          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={saveObservation} disabled={!canEdit || !draft.trim()} className={buttonClass(true)}>Save Observation</button>
            {session.status === 'InProgress'
              ? <button type="button" onClick={() => changeSessionState('Paused')} className={buttonClass()}>Pause Exploration</button>
              : <button type="button" onClick={() => changeSessionState('InProgress')} className={buttonClass()}>Resume Exploration</button>}
            <button type="button" onClick={() => setConfirmEnd(true)} className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50">End Exploration Session</button>
          </div>
        </section>

        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-blue-700">Session Evidence</p>
              <h2 className="mt-1 text-lg font-bold text-slate-900">Observation Timeline</h2>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{session.observations.length}</span>
          </div>
          {session.observations.length ? (
            <ol className="mt-4 space-y-3">
              {session.observations.map((observation, index) => (
                <li key={observation.id} className="relative border-l-2 border-blue-100 pl-4">
                  <span className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-blue-500" />
                  <p className="text-xs font-semibold text-slate-500">Observation {index + 1} · {formatDate(observation.createdAt)}</p>
                  <p className="mt-1 text-sm leading-5 text-slate-700">{observation.narrative}</p>
                  {observation.unexpected && <span className="mt-2 inline-block"><StatusBadge warning>Unexpected</StatusBadge></span>}
                  {observation.capabilityIds.length > 0 && <p className="mt-2 text-xs text-blue-800">{session.charterSnapshot.capabilities.filter((capability) => observation.capabilityIds.includes(capability.id)).map((capability) => capability.name).join(', ')}</p>}
                </li>
              ))}
            </ol>
          ) : <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">Your saved observations will appear here.</p>}
        </aside>
      </div>
    )
  }

  if (loading) return <p className="rounded-xl bg-white p-6 text-sm text-slate-600">Loading Explore workspace…</p>
  if (!ready) return <ErrorMessage>{error || 'Unable to load Explore workspace.'}</ErrorMessage>

  return (
    <>
      <div className="mb-6">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Explore</p>
        <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-[42px]">Exploration Sessions</h1>
        <p className="mt-2 max-w-3xl text-base leading-6 text-slate-600">Each session keeps a snapshot of its Mission, Capability scope, and Release context.</p>
      </div>
      {linkedSessions.length ? (
        <div className="grid gap-5 xl:grid-cols-[290px_minmax(0,1fr)]">
          <section className="h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="px-2 pb-3 font-bold text-slate-900">Session History</h2>
            <ul className="space-y-1">
              {linkedSessions.map((item) => (
                <li key={item.id}>
                  <button type="button" aria-pressed={selectedSessionId === item.id} onClick={() => setSelectedSessionId(item.id)} className={`w-full rounded-xl p-3 text-left ${selectedSessionId === item.id ? 'bg-blue-50 ring-1 ring-blue-200' : 'hover:bg-slate-50'}`}>
                    <span className="block truncate text-sm font-semibold text-slate-900">{item.charterSnapshot.title}</span>
                    <span className="mt-1 block text-xs text-slate-500">{productFor(products, item.productId)?.name ?? 'Product'} · {formatDate(item.startedAt)}</span>
                    <span className="mt-2 inline-block"><StatusBadge warning={item.status === 'InProgress' || item.status === 'Paused'}>{item.status === 'InProgress' ? 'In Progress' : item.status}</StatusBadge></span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          {renderWorkspace()}
        </div>
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <h2 className="text-lg font-bold text-slate-900">No exploration sessions yet</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">Choose an active Mission from the Mission Queue to start an exploration.</p>
          <button type="button" onClick={onOpenQueue} className={`mt-5 ${buttonClass(true)}`}>Open Mission Queue</button>
        </section>
      )}
      {confirmEnd && session && (
        <Modal title="End Exploration Session?" description="The session record and its original scope will be preserved. Ending a session does not automatically complete its Debrief." onClose={() => setConfirmEnd(false)}>
          <div className="space-y-4 p-6">
            {draft.trim()
              ? <p className="text-sm leading-6 text-amber-900">You have an unsaved observation. Save it before ending so it appears in the review.</p>
              : <p className="text-sm leading-6 text-slate-700">You can continue to Exploration Review after ending this session.</p>}
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setConfirmEnd(false)} className={buttonClass()}>Continue Exploring</button>
              <button type="button" onClick={() => endSession(Boolean(draft.trim()))} className={buttonClass(true)}>{draft.trim() ? 'Save Observation & End' : 'End Session'}</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

function emptyDebriefFields(): DebriefFields {
  return {
    whatExplored: '',
    whatHappened: '',
    whatOthersKnow: '',
    businessMeaning: '',
    nextSteps: ''
  }
}

export function DebriefsView({
  products,
  activeSessionId,
  onNavigate
}: {
  products: ExploreProduct[]
  activeSessionId: string | null
  onNavigate: (page: ExplorePageId) => void
}) {
  const { data, save, error, loading, ready } = useExploreData(products)
  const reviewableSessions = [...data.sessions]
    .filter((session) => session.status === 'Ended' || session.status === 'Reviewed')
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  const [selectedSessionId, setSelectedSessionId] = useState(
    reviewableSessions.find((item) => item.id === activeSessionId)?.id ?? reviewableSessions[0]?.id ?? ''
  )
  const [debriefFields, setDebriefFields] = useState<DebriefFields>(emptyDebriefFields)
  const [feedbackHeadline, setFeedbackHeadline] = useState('')
  const [feedbackImpact, setFeedbackImpact] = useState('')
  const [feedbackImprovement, setFeedbackImprovement] = useState('')
  const [feedbackCapabilities, setFeedbackCapabilities] = useState<string[]>([])
  const [feedbackObservations, setFeedbackObservations] = useState<string[]>([])
  const [localError, setLocalError] = useState('')
  const [savedMessage, setSavedMessage] = useState('')
  const session = reviewableSessions.find((item) => item.id === selectedSessionId) ?? null
  const product = session ? productFor(products, session.productId) : undefined
  const plan = product ? loadPlanningData(product) : null
  const mission = plan?.missions.find((item) => item.id === session?.missionId)
  const feedback = data.feedback.filter((item) => item.sessionId === session?.id)

  useEffect(() => {
    if (activeSessionId && reviewableSessions.some((item) => item.id === activeSessionId)) {
      setSelectedSessionId(activeSessionId)
    }
  }, [activeSessionId, data.sessions])

  useEffect(() => {
    if (!selectedSessionId && reviewableSessions.length) setSelectedSessionId(reviewableSessions[0].id)
  }, [reviewableSessions, selectedSessionId])

  useEffect(() => {
    setDebriefFields(session?.debrief?.fields ?? emptyDebriefFields())
    setFeedbackHeadline('')
    setFeedbackImpact('')
    setFeedbackImprovement('')
    setFeedbackCapabilities([])
    setFeedbackObservations([])
    setLocalError('')
    setSavedMessage('')
  }, [selectedSessionId])

  const saveSessionDebrief = async () => {
    if (!session) return
    if (!Object.values(debriefFields).some((value) => value.trim())) {
      setLocalError('Add at least one debrief response before saving.')
      return
    }
    const updated: ExplorationSession = { ...session, debrief: { fields: debriefFields, savedAt: new Date().toISOString() } }
    if (await save({ ...data, sessions: data.sessions.map((item) => item.id === session.id ? updated : item) })) {
      setLocalError('')
      setSavedMessage('Session debrief saved.')
    }
  }

  const saveFeedback = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!session || !feedbackHeadline.trim()) {
      setLocalError('Add a short summary of what the exploration revealed.')
      return
    }
    const item: Feedback = {
      id: createId(),
      sessionId: session.id,
      headline: feedbackHeadline.trim(),
      businessImpact: feedbackImpact.trim(),
      suggestedImprovement: feedbackImprovement.trim(),
      capabilityIds: feedbackCapabilities,
      observationIds: feedbackObservations,
      createdAt: new Date().toISOString()
    }
    if (await save({ ...data, feedback: [...data.feedback, item] })) {
      setFeedbackHeadline('')
      setFeedbackImpact('')
      setFeedbackImprovement('')
      setFeedbackCapabilities([])
      setFeedbackObservations([])
      setLocalError('')
      setSavedMessage('Feedback saved. It was not converted into a Risk Assessment, Defect, Mission, or readiness decision.')
    }
  }

  const completeReview = async () => {
    if (!session) return
    if (!session.debrief && !Object.values(debriefFields).some((value) => value.trim())) {
      setLocalError('Save a debrief response before completing this review.')
      return
    }
    const updated: ExplorationSession = { ...session, status: 'Reviewed' }
    if (await save({ ...data, sessions: data.sessions.map((item) => item.id === session.id ? updated : item) })) {
      setLocalError('')
      setSavedMessage('Exploration Review completed.')
    }
  }

  if (loading) return <p className="rounded-xl bg-white p-6 text-sm text-slate-600">Loading Explore workspace…</p>
  if (!ready) return <ErrorMessage>{error || 'Unable to load Explore workspace.'}</ErrorMessage>

  return (
    <>
      <div className="mb-6">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Explore</p>
        <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-[42px]">Debriefs</h1>
        <p className="mt-2 max-w-3xl text-base leading-6 text-slate-600">Review evidence and capture what the team should learn. Mission Notes stay with the charter; debriefs are session observations.</p>
      </div>
      {(localError || error) && <div className="mb-4"><ErrorMessage>{localError || error}</ErrorMessage></div>}
      {savedMessage && <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{savedMessage}</p>}
      {reviewableSessions.length ? (
        <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
          <section className="h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="px-2 pb-3 font-bold text-slate-900">Sessions to Review</h2>
            <ul className="space-y-1">
              {reviewableSessions.map((item) => (
                <li key={item.id}>
                  <button type="button" aria-pressed={selectedSessionId === item.id} onClick={() => setSelectedSessionId(item.id)} className={`w-full rounded-xl p-3 text-left ${selectedSessionId === item.id ? 'bg-blue-50 ring-1 ring-blue-200' : 'hover:bg-slate-50'}`}>
                    <span className="block text-sm font-semibold text-slate-900">{item.charterSnapshot.title}</span>
                    <span className="mt-1 block text-xs text-slate-500">{productFor(products, item.productId)?.name ?? 'Product'} · {formatDate(item.endedAt)}</span>
                    <span className="mt-2 inline-block"><StatusBadge warning={item.status !== 'Reviewed'}>{item.status === 'Reviewed' ? 'Reviewed' : 'Debrief Pending'}</StatusBadge></span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          {session && product && mission && plan ? (
            <div className="space-y-5">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-blue-700">{session.releaseNameSnapshot ?? 'No Release'} · {product.name}</p>
                    <h2 className="mt-1 text-2xl font-bold text-slate-950">What did you learn?</h2>
                    <p className="mt-1 text-sm text-slate-600">{session.charterSnapshot.title} · {formatDate(session.startedAt)} - {formatDate(session.endedAt)}</p>
                  </div>
                  <StatusBadge warning={session.status !== 'Reviewed'}>{session.status === 'Reviewed' ? 'Reviewed' : 'Debrief Pending'}</StatusBadge>
                </div>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <section className="rounded-xl bg-slate-50 p-4">
                    <h3 className="font-semibold text-slate-900">Mission Notes</h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{mission.notes || 'No Mission Notes.'}</p>
                  </section>
                </div>
                <h3 className="mt-5 font-semibold text-slate-900">Session Observations</h3>
                {session.observations.length ? (
                  <ul className="mt-2 space-y-2">
                    {session.observations.map((observation) => (
                      <li key={observation.id} className="rounded-lg border border-slate-200 p-3">
                        <p className="text-sm leading-6 text-slate-700">{observation.narrative}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {observation.unexpected && <StatusBadge warning>Unexpected discovery</StatusBadge>}
                          {session.charterSnapshot.capabilities.filter((capability) => observation.capabilityIds.includes(capability.id)).map((capability) => <span key={capability.id} className="rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-800">{capability.name}</span>)}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-sm text-slate-500">No observations were recorded.</p>}
              </section>


              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-bold text-slate-900">Session Debrief</h2>
                <p className="mt-1 text-sm text-slate-600">Capture what happened in this session without replacing the reusable Mission charter.</p>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {([
                    ['whatExplored', 'What did you explore?'],
                    ['whatHappened', 'What happened?'],
                    ['whatOthersKnow', 'What should others know?'],
                    ['businessMeaning', 'What does this mean for the business?'],
                    ['nextSteps', 'What should happen next?']
                  ] as const).map(([field, label]) => (
                    <label key={field} className="block text-sm font-semibold text-slate-700">
                      {label}
                      <textarea value={debriefFields[field]} onChange={(event) => setDebriefFields({ ...debriefFields, [field]: event.target.value })} rows={3} className={inputClass()} />
                    </label>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <button type="button" onClick={saveSessionDebrief} className={buttonClass()}>Save Session Debrief</button>
                  <button type="button" onClick={completeReview} className={buttonClass(true)}>Complete Review</button>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4">
                  <h2 className="text-lg font-bold text-slate-900">Feedback</h2>
                  <p className="mt-1 text-sm text-slate-600">What did you learn, and what should the team know?</p>
                </div>
                {feedback.length ? (
                  <ul className="mb-5 space-y-3">
                    {feedback.map((item) => (
                      <li key={item.id} className="rounded-xl bg-slate-50 p-4">
                        <p className="font-semibold text-slate-900">{item.headline}</p>
                        {item.businessImpact && <p className="mt-2 text-sm text-slate-600"><strong>Business Impact:</strong> {item.businessImpact}</p>}
                        {item.suggestedImprovement && <p className="mt-1 text-sm text-slate-600"><strong>Suggested Improvement:</strong> {item.suggestedImprovement}</p>}
                        <p className="mt-2 text-xs text-slate-500">{formatDate(item.createdAt)}</p>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mb-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">What did this exploration reveal?</p>}
                <form onSubmit={saveFeedback} className="space-y-4 border-t border-slate-100 pt-4">
                  <label className="block text-sm font-semibold text-slate-700">
                    What did you learn, and what should the team know?
                    <textarea value={feedbackHeadline} onChange={(event) => setFeedbackHeadline(event.target.value)} rows={3} required className={inputClass()} />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-sm font-semibold text-slate-700">Business Impact<textarea value={feedbackImpact} onChange={(event) => setFeedbackImpact(event.target.value)} rows={2} className={inputClass()} /></label>
                    <label className="text-sm font-semibold text-slate-700">Suggested Improvement<textarea value={feedbackImprovement} onChange={(event) => setFeedbackImprovement(event.target.value)} rows={2} className={inputClass()} /></label>
                  </div>
                  <fieldset>
                    <legend className="text-sm font-semibold text-slate-800">Related Capabilities</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {session.charterSnapshot.capabilities.map((capability) => (
                        <label key={capability.id} className="flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-xs">
                          <input type="checkbox" checked={feedbackCapabilities.includes(capability.id)} onChange={(event) => setFeedbackCapabilities(event.target.checked
                            ? [...feedbackCapabilities, capability.id]
                            : feedbackCapabilities.filter((id) => id !== capability.id))} className="accent-blue-600" />
                          {capability.name}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  {session.observations.length > 0 && (
                    <fieldset>
                      <legend className="text-sm font-semibold text-slate-800">Supporting Observations</legend>
                      <div className="mt-2 space-y-2">
                        {session.observations.map((observation) => (
                          <label key={observation.id} className="flex items-start gap-2 text-sm text-slate-600">
                            <input type="checkbox" checked={feedbackObservations.includes(observation.id)} onChange={(event) => setFeedbackObservations(event.target.checked
                              ? [...feedbackObservations, observation.id]
                              : feedbackObservations.filter((id) => id !== observation.id))} className="mt-1 accent-blue-600" />
                            <span>{observation.narrative}{observation.unexpected && <strong className="ml-1 text-amber-800">(unexpected)</strong>}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}
                  <div className="flex justify-end"><button type="submit" className={buttonClass(true)}>Save Feedback</button></div>
                </form>
              </section>

              <section className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <button type="button" onClick={() => onNavigate('map')} className={buttonClass()}>Return to Product Map</button>
                <button type="button" onClick={() => onNavigate('risk-assessment')} className={buttonClass()}>Review Risk Assessments</button>
                <button type="button" onClick={() => onNavigate('map')} className={buttonClass()}>Create Follow-up Mission from a Capability</button>
                <button type="button" onClick={() => onNavigate('mission-queue')} className={buttonClass()}>Explore Another Mission</button>
              </section>
            </div>
          ) : (
            <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <h2 className="text-lg font-bold text-slate-900">Select a session to debrief</h2>
              <p className="mt-2 text-sm text-slate-600">Choose a completed exploration from the list.</p>
            </section>
          )}
        </div>
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <h2 className="text-lg font-bold text-slate-900">What did this exploration reveal?</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">End an Exploration Session to review observations, record a debrief observation, and add feedback.</p>
          <button type="button" onClick={() => onNavigate('sessions')} className={`mt-5 ${buttonClass(true)}`}>View Exploration Sessions</button>
        </section>
      )}
    </>
  )
}

export function FutureEnterpriseView() {
  const previewCards: { title: string; icon: ReactNode }[] = [
    {
      title: 'Capability Intelligence',
      icon: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M4 10h16M10 4v16M15 10v10" /></>
    },
    {
      title: 'Evidence Synthesis',
      icon: <><path d="M3 5.5c3-1.2 6-.7 9 1.5 3-2.2 6-2.7 9-1.5v13c-3-1.2-6-.7-9 1.5-3-2.2-6-2.7-9-1.5v-13Z" /><path d="M12 7v13" /></>
    },
    {
      title: 'Decision Support',
      icon: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></>
    }
  ]
  return (
    <div>
      <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Learn from experience</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-950">Learn</h1>
        </div>
      </header>
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-blue-600" />
          Future Enterprise Capability
        </span>
        <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-950">Turn exploration evidence into actionable intelligence.</h2>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-600">
          Learn is planned as a future enterprise capability that will help organizations interpret evidence, identify patterns, and support informed decisions.
        </p>
      </section>
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {previewCards.map((card) => (
          <article key={card.title} className="rounded-xl border border-slate-200 bg-white p-5">
            <div aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-700">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                {card.icon}
              </svg>
            </div>
            <h2 className="mt-4 text-base font-bold text-slate-900">{card.title}</h2>
            <p className="mt-4 text-sm leading-6 text-slate-600">Planned for a future enterprise release.</p>
          </article>
        ))}
      </div>
    </div>
  )
}
