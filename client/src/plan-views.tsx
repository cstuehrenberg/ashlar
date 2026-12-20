import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { apiRequest, readApiError } from './api'

export interface PlanningProduct {
  id: string
  name: string
  attributes: string[]
  components: string[]
  capabilities: string[]
}

export interface MapAttribute {
  id: string
  name: string
  description: string
  businessImportance: string
  active: boolean
}

export interface MapComponent {
  id: string
  name: string
  description: string
  active: boolean
}

export interface CapabilityConnection {
  componentId: string
  attributeId: string
}

export interface MapCapability {
  id: string
  name: string
  description: string
  expectedOutcome: string
  connections: CapabilityConnection[]
  active: boolean
}

type RiskStatus = 'Assessed' | 'Not Assessed' | 'Requires Review'

export interface RiskAssessment {
  id: string
  statement: string
  businessImpact: string
  likelihood: string
  rationale: string
  attributeId: string
  componentId: string
  capabilityId: string
  status: RiskStatus
}

export interface MissionSession {
  id?: string
  date: string
  status: string
}

export interface Mission {
  id: string
  title: string
  question: string
  notes: string
  capabilityIds: string[]
  releaseId?: string | null
  status: 'Draft' | 'Active' | 'Archived'
  reviewRequired: boolean
  sessions: MissionSession[]
}

export interface PlanWorkspaceData {
  attributes: MapAttribute[]
  components: MapComponent[]
  capabilities: MapCapability[]
  risks: RiskAssessment[]
  missions: Mission[]
}

interface ProductViewProps {
  product: PlanningProduct
}

const emptyWorkspace = (): PlanWorkspaceData => ({
  attributes: [],
  components: [],
  capabilities: [],
  risks: [],
  missions: []
})

const planningCache = new Map<string, { data: PlanWorkspaceData; rowVersion: string }>()

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPlanWorkspaceData(value: unknown): value is PlanWorkspaceData {
  return isRecord(value) &&
    Array.isArray(value.attributes) &&
    Array.isArray(value.components) &&
    Array.isArray(value.capabilities) &&
    Array.isArray(value.risks) &&
    Array.isArray(value.missions)
}

export async function loadPlanningWorkspace(productId: string, signal?: AbortSignal): Promise<PlanWorkspaceData> {
  const response = await apiRequest(`/api/products/${productId}/workspace`, { signal })
  if (!response.ok) {
    throw new Error(await readApiError(response, 'Unable to load the product plan.'))
  }
  const result: unknown = await response.json()
  if (!isRecord(result) || !isPlanWorkspaceData(result.data) ||
    (typeof result.rowVersion !== 'string' && typeof result.rowVersion !== 'number')) {
    throw new Error('The planning service returned an invalid workspace.')
  }
  const rowVersion = String(result.rowVersion)
  planningCache.set(productId, { data: result.data, rowVersion })
  return result.data
}

export function loadPlanningData(product: PlanningProduct): PlanWorkspaceData {
  return planningCache.get(product.id)?.data ?? emptyWorkspace()
}

export async function savePlanningData(product: PlanningProduct, data: PlanWorkspaceData): Promise<PlanWorkspaceData> {
  const cached = planningCache.get(product.id)
  if (!cached) throw new Error('The product plan is not loaded. Reload the page and try again.')
  const response = await apiRequest(`/api/products/${product.id}/workspace`, {
    method: 'PUT'
  }, { data, rowVersion: cached.rowVersion })
  if (!response.ok) {
    throw new Error(await readApiError(response, 'Unable to save the product plan.'))
  }
  const result: unknown = await response.json()
  if (!isRecord(result) || !isPlanWorkspaceData(result.data) ||
    (typeof result.rowVersion !== 'string' && typeof result.rowVersion !== 'number')) {
    throw new Error('The planning service returned an invalid saved workspace.')
  }
  const rowVersion = String(result.rowVersion)
  planningCache.set(product.id, { data: result.data, rowVersion })
  return result.data
}

function useWorkspaceData(product: PlanningProduct) {
  const [data, setData] = useState(() => loadPlanningData(product))
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void loadPlanningWorkspace(product.id).then((workspace) => {
      if (active) {
        setData(workspace)
        setError('')
      }
    }).catch((loadError: unknown) => {
      if (active) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load the product plan.')
      }
    })
    return () => { active = false }
  }, [product.id])
  const save = (next: PlanWorkspaceData) => {
    setError('')
    void savePlanningData(product, next).then(setData).catch((saveError: unknown) => {
      console.error(`Unable to save planning data for product ${product.name}:`, saveError)
      setError(saveError instanceof Error ? saveError.message : 'Unable to save the product plan.')
    })
  }
  return { data, save, error }
}

function createId(): string {
  return crypto.randomUUID()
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
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="plan-dialog-title" className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl ${wide ? 'max-w-3xl' : 'max-w-xl'}`}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div>
            <h2 id="plan-dialog-title" className="text-xl font-bold text-slate-900">{title}</h2>
            <p className="mt-1 text-sm leading-5 text-slate-600">{description}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">×</button>
        </div>
        {children}
      </section>
    </div>
  )
}

function fieldClass(): string {
  return 'mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-900 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100'
}

function selectClass(): string {
  return 'mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100'
}

function buttonClass(primary = false): string {
  return primary
    ? 'rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700'
    : 'rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50'
}

function ErrorNotice({ message }: { message: string }) {
  if (!message) return null
  return <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{message}</p>
}

function StatusBadge({ children, warning = false }: { children: ReactNode; warning?: boolean }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${warning ? 'bg-amber-100 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}>
      {children}
    </span>
  )
}

function AttributeComponentEditor({
  kind,
  initial,
  relatedCount,
  onClose,
  onSave
}: {
  kind: 'attribute' | 'component'
  initial?: MapAttribute | MapComponent
  relatedCount: number
  onClose: () => void
  onSave: (value: MapAttribute | MapComponent) => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [businessImportance, setBusinessImportance] = useState(
    initial && 'businessImportance' in initial ? initial.businessImportance : ''
  )
  const [active, setActive] = useState(initial?.active ?? true)
  const [error, setError] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Enter a name before saving.')
      return
    }
    if (kind === 'attribute') {
      onSave({
        id: initial?.id ?? createId(),
        name: name.trim(),
        description: description.trim(),
        businessImportance: businessImportance.trim(),
        active
      })
    } else {
      onSave({
        id: initial?.id ?? createId(),
        name: name.trim(),
        description: description.trim(),
        active
      })
    }
  }

  return (
    <Modal
      title={initial ? `Edit ${kind}` : `Add ${kind}`}
      description={kind === 'attribute' ? 'Describe a product priority and why it matters.' : 'Describe a product area and the work it supports.'}
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4 p-6">
        <label className="block text-sm font-semibold text-slate-700">
          Name
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={255} required className={fieldClass()} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Description
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} className={fieldClass()} />
        </label>
        {kind === 'attribute' && (
          <label className="block text-sm font-semibold text-slate-700">
            Business importance
            <input value={businessImportance} onChange={(event) => setBusinessImportance(event.target.value)} maxLength={100} className={fieldClass()} />
          </label>
        )}
        {initial && (
          <div className="rounded-lg border border-slate-200 p-3">
            <label className="flex items-start gap-3 text-sm font-semibold text-slate-700">
              <input type="checkbox" checked={!active} onChange={(event) => setActive(!event.target.checked)} className="mt-0.5 accent-blue-600" />
              <span>
                Deactivate {kind}
                <span className="mt-1 block font-normal text-slate-500">
                  {relatedCount
                    ? `${relatedCount} active map connection${relatedCount === 1 ? '' : 's'} will be hidden; history is retained.`
                    : 'This record will be hidden from the active product map.'}
                </span>
              </span>
            </label>
          </div>
        )}
        <ErrorNotice message={error} />
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={buttonClass()}>Cancel</button>
          <button type="submit" className={buttonClass(true)}>Save {kind}</button>
        </div>
      </form>
    </Modal>
  )
}

function CapabilityEditor({
  initial,
  attributes,
  components,
  relatedWorkCount,
  onClose,
  onSave
}: {
  initial?: MapCapability
  attributes: MapAttribute[]
  components: MapComponent[]
  relatedWorkCount: number
  onClose: () => void
  onSave: (value: MapCapability) => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [expectedOutcome, setExpectedOutcome] = useState(initial?.expectedOutcome ?? '')
  const [connections, setConnections] = useState(initial?.connections ?? [])
  const [componentId, setComponentId] = useState('')
  const [attributeId, setAttributeId] = useState('')
  const [active, setActive] = useState(initial?.active ?? true)
  const [error, setError] = useState('')
  const activeComponents = components.filter((component) => component.active)
  const activeAttributes = attributes.filter((attribute) => attribute.active)

  const addConnection = () => {
    if (!componentId || !attributeId) {
      setError('Choose both a product area and a priority.')
      return
    }
    if (connections.some((connection) =>
      connection.componentId === componentId && connection.attributeId === attributeId
    )) {
      setError('That connection already exists.')
      return
    }
    setConnections([...connections, { componentId, attributeId }])
    setComponentId('')
    setAttributeId('')
    setError('')
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Enter a capability name before saving.')
      return
    }
    if (active && !connections.length && !initial) {
      setError('Add at least one product-area and priority connection before saving an active capability.')
      return
    }
    onSave({
      id: initial?.id ?? createId(),
      name: name.trim(),
      description: description.trim(),
      expectedOutcome: expectedOutcome.trim(),
      connections,
      active
    })
  }

  return (
    <Modal
      title="What should this part of the software accomplish?"
      description="Keep the product map useful and clear for everyone who explores this product."
      onClose={onClose}
      wide
    >
      <form onSubmit={submit} className="space-y-4 p-6">
        <label className="block text-sm font-semibold text-slate-700">
          Capability name
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={255} required className={fieldClass()} placeholder="e.g. Find items by location" />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Description
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={2} className={fieldClass()} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Expected business outcome
          <textarea value={expectedOutcome} onChange={(event) => setExpectedOutcome(event.target.value)} rows={2} className={fieldClass()} />
        </label>
        <section className="rounded-xl border border-slate-200 p-4">
          <h3 className="font-semibold text-slate-900">Product map connections</h3>
          {connections.length ? (
            <ul className="mt-3 space-y-2">
              {connections.map((connection) => {
                const component = components.find((item) => item.id === connection.componentId)
                const attribute = attributes.find((item) => item.id === connection.attributeId)
                return (
                  <li key={`${connection.componentId}-${connection.attributeId}`} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                    <span>{component?.name ?? 'Inactive product area'} × {attribute?.name ?? 'Inactive priority'}</span>
                    <button
                      type="button"
                      onClick={() => setConnections(connections.filter((item) =>
                        item.componentId !== connection.componentId || item.attributeId !== connection.attributeId
                      ))}
                      className="font-semibold text-red-700 hover:text-red-900"
                    >
                      Remove
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : <p className="mt-2 text-sm text-slate-500">No map connections yet.</p>}
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <label className="text-sm font-medium text-slate-700">
              Product area
              <select value={componentId} onChange={(event) => setComponentId(event.target.value)} className={selectClass()}>
                <option value="">Select an area</option>
                {activeComponents.map((component) => <option key={component.id} value={component.id}>{component.name}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Priority
              <select value={attributeId} onChange={(event) => setAttributeId(event.target.value)} className={selectClass()}>
                <option value="">Select a priority</option>
                {activeAttributes.map((attribute) => <option key={attribute.id} value={attribute.id}>{attribute.name}</option>)}
              </select>
            </label>
            <button type="button" onClick={addConnection} className={`${buttonClass()} self-end`}>Add Connection</button>
          </div>
        </section>
        {initial && (
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-sm text-slate-600">{relatedWorkCount} related risk assessments and missions will keep their history.</p>
            <label className="mt-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <input type="checkbox" checked={!active} onChange={(event) => setActive(!event.target.checked)} className="accent-blue-600" />
              Deactivate capability
            </label>
          </div>
        )}
        <ErrorNotice message={error} />
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={buttonClass()}>Cancel</button>
          <button type="submit" className={buttonClass(true)}>Review Changes</button>
        </div>
      </form>
    </Modal>
  )
}

type RiskDraft = Omit<RiskAssessment, 'id'> & { id?: string }

function RiskEditor({
  initial,
  attributes,
  components,
  capabilities,
  onClose,
  onSave
}: {
  initial?: RiskDraft
  attributes: MapAttribute[]
  components: MapComponent[]
  capabilities: MapCapability[]
  onClose: () => void
  onSave: (risk: RiskAssessment) => void
}) {
  const [statement, setStatement] = useState(initial?.statement ?? '')
  const [businessImpact, setBusinessImpact] = useState(initial?.businessImpact ?? '')
  const [likelihood, setLikelihood] = useState(initial?.likelihood ?? '')
  const [rationale, setRationale] = useState(initial?.rationale ?? '')
  const [attributeId, setAttributeId] = useState(initial?.attributeId ?? '')
  const [componentId, setComponentId] = useState(initial?.componentId ?? '')
  const [capabilityId, setCapabilityId] = useState(initial?.capabilityId ?? '')
  const [status, setStatus] = useState<RiskStatus>(initial?.status ?? 'Not Assessed')
  const [error, setError] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!statement.trim() || !businessImpact.trim() || !rationale.trim()) {
      setError('Complete the risk statement, business impact, and assessment rationale.')
      return
    }
    onSave({
      id: initial?.id ?? createId(),
      statement: statement.trim(),
      businessImpact: businessImpact.trim(),
      likelihood: likelihood.trim(),
      rationale: rationale.trim(),
      attributeId,
      componentId,
      capabilityId,
      status
    })
  }

  return (
    <Modal
      title="What could go wrong?"
      description="Describe a business uncertainty in your own words. Numerical scoring is not needed."
      onClose={onClose}
      wide
    >
      <form onSubmit={submit} className="space-y-4 p-6">
        <label className="block text-sm font-semibold text-slate-700">
          Risk statement
          <textarea value={statement} onChange={(event) => setStatement(event.target.value)} rows={2} required className={fieldClass()} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Business impact
          <textarea value={businessImpact} onChange={(event) => setBusinessImpact(event.target.value)} rows={2} required className={fieldClass()} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Likelihood <span className="font-normal text-slate-500">(optional, qualitative)</span>
          <input value={likelihood} onChange={(event) => setLikelihood(event.target.value)} maxLength={100} placeholder="e.g. Possible during peak hours" className={fieldClass()} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Assessment rationale
          <textarea value={rationale} onChange={(event) => setRationale(event.target.value)} rows={2} required className={fieldClass()} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold text-slate-700">
            Priority
            <select value={attributeId} onChange={(event) => setAttributeId(event.target.value)} className={selectClass()}>
              <option value="">No specific priority</option>
              {attributes.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">
            Product area
            <select value={componentId} onChange={(event) => setComponentId(event.target.value)} className={selectClass()}>
              <option value="">No specific area</option>
              {components.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">
            Capability
            <select value={capabilityId} onChange={(event) => setCapabilityId(event.target.value)} className={selectClass()}>
              <option value="">No specific capability</option>
              {capabilities.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">
            Assessment status
            <select value={status} onChange={(event) => setStatus(event.target.value as RiskStatus)} className={selectClass()}>
              <option value="Assessed">Assessed</option>
              <option value="Not Assessed">Not Assessed</option>
              <option value="Requires Review">Requires Review</option>
            </select>
          </label>
        </div>
        <ErrorNotice message={error} />
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={buttonClass()}>Cancel</button>
          <button type="submit" className={buttonClass(true)}>Save Assessment</button>
        </div>
      </form>
    </Modal>
  )
}

function MissionEditor({
  initial,
  capabilities,
  requiredCapabilityId,
  onClose,
  onSave
}: {
  initial?: Mission
  capabilities: MapCapability[]
  requiredCapabilityId?: string
  onClose: () => void
  onSave: (mission: Mission) => void
}) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [question, setQuestion] = useState(initial?.question ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [status, setStatus] = useState<Mission['status']>(initial?.status ?? 'Draft')
  const [capabilityIds, setCapabilityIds] = useState<string[]>(
    initial?.capabilityIds ?? (requiredCapabilityId ? [requiredCapabilityId] : [])
  )
  const [error, setError] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!title.trim() || !question.trim()) {
      setError('Enter a mission title and exploration question.')
      return
    }
    if (status === 'Active' && capabilityIds.length === 0) {
      setError('Link at least one active capability before activating this mission.')
      return
    }
    if (status === 'Active' && !initial?.releaseId) {
      setError('Assign this Mission to a Release in Explore before activating it.')
      return
    }
    onSave({
      id: initial?.id ?? createId(),
      title: title.trim(),
      question: question.trim(),
      notes: notes.trim(),
      capabilityIds,
      releaseId: initial?.releaseId ?? null,
      status,
      reviewRequired: initial?.reviewRequired ?? false,
      sessions: initial?.sessions ?? []
    })
  }

  return (
    <Modal
      title={initial ? 'Edit Mission' : 'Create Mission'}
      description={requiredCapabilityId ? 'Create this exploration charter from the selected capability.' : 'A mission is a reusable exploration charter.'}
      onClose={onClose}
      wide
    >
      <form onSubmit={submit} className="space-y-4 p-6">
        <label className="block text-sm font-semibold text-slate-700">
          Mission title
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={255} required className={fieldClass()} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Exploration question
          <textarea value={question} onChange={(event) => setQuestion(event.target.value)} rows={3} required className={fieldClass()} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Mission notes
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} className={fieldClass()} />
          <span className="mt-1 block font-normal text-slate-500">Notes are separate from the mission debrief.</span>
        </label>
        <fieldset className="rounded-xl border border-slate-200 p-4">
          <legend className="px-1 text-sm font-semibold text-slate-800">Linked capabilities</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {capabilities.filter((capability) => capability.active).map((capability) => (
              <label key={capability.id} className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={capabilityIds.includes(capability.id)}
                  onChange={(event) => setCapabilityIds(event.target.checked
                    ? [...capabilityIds, capability.id]
                    : capabilityIds.filter((id) => id !== capability.id))}
                  className="mt-0.5 accent-blue-600"
                />
                {capability.name}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm font-semibold text-slate-700">
          Status
          <select value={status} onChange={(event) => setStatus(event.target.value as Mission['status'])} className={selectClass()}>
            <option value="Draft">Draft</option>
            <option value="Active">Active</option>
            <option value="Archived">Archived</option>
          </select>
        </label>
        <ErrorNotice message={error} />
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={buttonClass()}>Cancel</button>
          <button type="submit" className={buttonClass(true)}>{status === 'Active' ? 'Activate Mission' : 'Save Draft'}</button>
        </div>
      </form>
    </Modal>
  )
}

function MissionDetails({
  mission,
  capabilities,
  onClose,
  onUpdate
}: {
  mission: Mission
  capabilities: MapCapability[]
  onClose: () => void
  onUpdate: (mission: Mission) => void
}) {
  const [editing, setEditing] = useState(false)
  const [notes, setNotes] = useState(mission.notes)
  const [editNotes, setEditNotes] = useState(false)
  const linkedCapabilities = capabilities.filter((capability) => mission.capabilityIds.includes(capability.id))

  if (editing) {
    return (
      <MissionEditor
        initial={mission}
        capabilities={capabilities}
        onClose={() => setEditing(false)}
        onSave={(updated) => {
          onUpdate(updated)
          setEditing(false)
        }}
      />
    )
  }

  return (
    <Modal title={mission.title} description="Mission charter and related exploration history." onClose={onClose} wide>
      <div className="space-y-5 p-6">
        {mission.reviewRequired && (
          <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4">
            <h3 className="font-bold text-amber-950">Mission Review Required</h3>
            <p className="mt-1 text-sm leading-5 text-amber-900">
              A linked capability has changed. Review this Mission before adding it to a Release or starting a new Exploration Session. Past and active sessions remain unchanged.
            </p>
            <button type="button" onClick={() => onUpdate({ ...mission, reviewRequired: false })} className="mt-3 text-sm font-semibold text-amber-950 underline">
              Complete Mission Review
            </button>
          </div>
        )}
        <StatusBadge warning={mission.reviewRequired}>{mission.reviewRequired ? 'Review Required' : mission.status}</StatusBadge>
        <section>
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">Exploration Question</h3>
          <p className="mt-2 leading-6 text-slate-800">{mission.question}</p>
        </section>
        <section>
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">Linked Capabilities</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {linkedCapabilities.length
              ? linkedCapabilities.map((capability) => <span key={capability.id} className="rounded-full bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-800">{capability.name}</span>)
              : <p className="text-sm text-slate-500">No capabilities linked.</p>}
          </div>
        </section>
        <section className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold text-slate-900">Mission Notes</h3>
            <button type="button" onClick={() => setEditNotes((value) => !value)} className="text-sm font-semibold text-blue-700 hover:text-blue-900">
              {editNotes ? 'Cancel' : 'Edit Notes'}
            </button>
          </div>
          {editNotes ? (
            <div className="mt-3 space-y-3">
              <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} className={fieldClass()} />
              <button type="button" onClick={() => { onUpdate({ ...mission, notes }); setEditNotes(false) }} className={buttonClass(true)}>Save Notes</button>
            </div>
          ) : <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{mission.notes || 'No mission notes have been added.'}</p>}
        </section>
        <section>
          <h3 className="font-semibold text-slate-900">Exploration History</h3>
          {mission.sessions.length ? (
            <ul className="mt-2 space-y-2">
              {mission.sessions.map((session, index) => (
                <li key={`${session.date}-${index}`} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                  <span>{session.date}</span><StatusBadge>{session.status}</StatusBadge>
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-slate-500">No exploration sessions have been recorded.</p>}
        </section>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={() => setEditing(true)} className={buttonClass()}>Edit Mission</button>
          <button type="button" onClick={onClose} className={buttonClass(true)}>Done</button>
        </div>
      </div>
    </Modal>
  )
}

export function ProductMapView({
  product,
  onOpenRisk,
  onOpenMissions
}: ProductViewProps & {
  onOpenRisk: () => void
  onOpenMissions: () => void
}) {
  const { data, save, error } = useWorkspaceData(product)
  const [editingMap, setEditingMap] = useState(false)
  const [areaFilter, setAreaFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [selectedCell, setSelectedCell] = useState<CapabilityConnection | null>(null)
  const [selectedCapabilityId, setSelectedCapabilityId] = useState<string | null>(null)
  const [attributeEditor, setAttributeEditor] = useState<MapAttribute | null | undefined>(undefined)
  const [componentEditor, setComponentEditor] = useState<MapComponent | null | undefined>(undefined)
  const [capabilityEditor, setCapabilityEditor] = useState<MapCapability | null | undefined>(undefined)
  const [riskEditor, setRiskEditor] = useState<RiskDraft | null>(null)
  const [missionEditor, setMissionEditor] = useState<{ capabilityId: string } | null>(null)
  const [missionDetails, setMissionDetails] = useState<Mission | null>(null)
  const [pendingCapability, setPendingCapability] = useState<MapCapability | null>(null)
  const [pendingEntityChange, setPendingEntityChange] = useState<{
    kind: 'attribute' | 'component'
    value: MapAttribute | MapComponent
  } | null>(null)

  const preferredAttributeOrder = ['Accuracy', 'Reliability', 'Ease of Use', 'Speed', 'Security', 'Accessibility']
  const preferredComponentOrder = ['Inventory', 'Order Fulfillment', 'Returns']
  const orderedByPreference = <T extends { name: string }>(items: T[], preferredNames: string[]) =>
    [...items].sort((a, b) => {
      const aIndex = preferredNames.indexOf(a.name)
      const bIndex = preferredNames.indexOf(b.name)
      if (aIndex < 0 && bIndex < 0) return 0
      if (aIndex < 0) return 1
      if (bIndex < 0) return -1
      return aIndex - bIndex
    })
  const activeAttributes = orderedByPreference(data.attributes.filter((attribute) => attribute.active), preferredAttributeOrder)
  const activeComponents = orderedByPreference(data.components.filter((component) => component.active), preferredComponentOrder)
  const activeCapabilities = data.capabilities.filter((capability) => capability.active)
  const visibleAttributes = activeAttributes.filter((attribute) => !priorityFilter || attribute.id === priorityFilter)
  const visibleComponents = activeComponents.filter((component) => !areaFilter || component.id === areaFilter)
  const selectedCapability = activeCapabilities.find((capability) => capability.id === selectedCapabilityId) ?? null
  const selectedCapabilities = useMemo(() => {
    if (!selectedCell) return activeCapabilities
    return activeCapabilities.filter((capability) => capability.connections.some((connection) =>
      connection.componentId === selectedCell.componentId && connection.attributeId === selectedCell.attributeId
    ))
  }, [activeCapabilities, selectedCell])
  const linkedMissions = selectedCapability
    ? data.missions.filter((mission) => mission.capabilityIds.includes(selectedCapability.id))
    : []
  const relatedRisks = selectedCapability
    ? data.risks.filter((risk) => risk.capabilityId === selectedCapability.id)
    : []

  const saveRisk = (risk: RiskAssessment) => {
    save({ ...data, risks: data.risks.some((item) => item.id === risk.id)
      ? data.risks.map((item) => item.id === risk.id ? risk : item)
      : [...data.risks, risk] })
    setRiskEditor(null)
  }

  const saveMission = (mission: Mission) => {
    save({ ...data, missions: data.missions.some((item) => item.id === mission.id)
      ? data.missions.map((item) => item.id === mission.id ? mission : item)
      : [...data.missions, mission] })
    setMissionEditor(null)
  }

  const commitCapability = (capability: MapCapability) => {
    const existing = data.capabilities.find((item) => item.id === capability.id)
    const changed = Boolean(existing && JSON.stringify(existing) !== JSON.stringify(capability))
    const nextCapability = { ...capability, id: capability.id || createId() }
    save({
      ...data,
      capabilities: existing
        ? data.capabilities.map((item) => item.id === existing.id ? nextCapability : item)
        : [...data.capabilities, nextCapability],
      missions: changed
        ? data.missions.map((mission) => mission.capabilityIds.includes(capability.id)
          ? { ...mission, reviewRequired: true }
          : mission)
        : data.missions
    })
    setSelectedCapabilityId(nextCapability.id)
    setCapabilityEditor(undefined)
    setPendingCapability(null)
  }

  const requestCapabilitySave = (capability: MapCapability) => {
    const existing = data.capabilities.find((item) => item.id === capability.id)
    if (!existing || JSON.stringify(existing) !== JSON.stringify(capability)) {
      setPendingCapability(capability)
    } else {
      commitCapability(capability)
    }
  }

  const requestEntityChange = (kind: 'attribute' | 'component', value: MapAttribute | MapComponent) => {
    setPendingEntityChange({ kind, value })
  }

  const applyEntityChange = () => {
    if (!pendingEntityChange) return
    const { kind, value } = pendingEntityChange
    const affectedCapabilityIds = new Set(data.capabilities
      .filter((capability) => capability.connections.some((connection) =>
        kind === 'attribute'
          ? connection.attributeId === value.id
          : connection.componentId === value.id
      ))
      .map((capability) => capability.id))
    const missions = data.missions.map((mission) =>
      mission.capabilityIds.some((capabilityId) => affectedCapabilityIds.has(capabilityId))
        ? { ...mission, reviewRequired: true }
        : mission
    )
    if (kind === 'attribute' && 'businessImportance' in value) {
      save({
        ...data,
        attributes: data.attributes.some((item) => item.id === value.id)
          ? data.attributes.map((item) => item.id === value.id ? value : item)
          : [...data.attributes, value],
        missions
      })
      setAttributeEditor(undefined)
    } else if (kind === 'component' && !('businessImportance' in value)) {
      save({
        ...data,
        components: data.components.some((item) => item.id === value.id)
          ? data.components.map((item) => item.id === value.id ? value : item)
          : [...data.components, value],
        missions
      })
      setComponentEditor(undefined)
    }
    setPendingEntityChange(null)
  }

  const saveMissionUpdate = (mission: Mission) => {
    save({ ...data, missions: data.missions.map((item) => item.id === mission.id ? mission : item) })
    setMissionDetails(mission)
  }

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Plan / Attributes · Components · Capabilities</p>
          <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-[42px]">Product Map</h1>
          <p className="mt-2 max-w-3xl text-base leading-6 text-slate-600">
            See how the things people need to do connect to product areas and business priorities in {product.name}.
          </p>
        </div>
        <button type="button" onClick={() => setEditingMap((value) => !value)} className={buttonClass(editingMap)}>
          {editingMap ? 'Done Editing' : 'Edit Map'}
        </button>
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.9fr)]">
        <section className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Explore the connections</h2>
                <p className="mt-1 text-sm text-slate-600">Choose a cell to see what people can accomplish where a product area meets a priority.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-600">
                  Product area
                  <select value={areaFilter} onChange={(event) => setAreaFilter(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800">
                    <option value="">All product areas</option>
                    {activeComponents.map((component) => <option key={component.id} value={component.id}>{component.name}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-600">
                  Priority
                  <select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800">
                    <option value="">All priorities</option>
                    {activeAttributes.map((attribute) => <option key={attribute.id} value={attribute.id}>{attribute.name}</option>)}
                  </select>
                </label>
              </div>
            </div>
            <div role="region" aria-label="Scrollable product map matrix" className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
              {visibleAttributes.length && visibleComponents.length ? (
                <table className="w-full min-w-[560px] border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-left">
                      <th className="min-w-40 border-b border-r border-slate-200 px-4 py-3 font-semibold text-slate-600">Product areas / Priorities</th>
                      {visibleAttributes.map((attribute) => (
                        <th key={attribute.id} className="min-w-32 border-b border-r border-slate-200 px-3 py-3 text-center font-semibold text-slate-700">{attribute.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleComponents.map((component) => (
                      <tr key={component.id}>
                        <th scope="row" className="border-b border-r border-slate-200 bg-slate-50/70 px-4 py-3 text-left font-semibold text-slate-800">{component.name}</th>
                        {visibleAttributes.map((attribute) => {
                          const count = activeCapabilities.reduce((total, capability) => total + capability.connections.filter((connection) =>
                            connection.componentId === component.id && connection.attributeId === attribute.id
                          ).length, 0)
                          const isSelected = selectedCell?.componentId === component.id && selectedCell.attributeId === attribute.id
                          return (
                            <td key={attribute.id} className="border-b border-r border-slate-200 p-2 text-center">
                              <button
                                type="button"
                                aria-label={`${component.name}, ${attribute.name}: ${count} capabilities`}
                                aria-pressed={isSelected}
                                onClick={() => setSelectedCell({ componentId: component.id, attributeId: attribute.id })}
                                className={`grid h-11 w-full place-items-center rounded-lg font-bold transition ${isSelected ? 'bg-blue-600 text-white' : count ? 'bg-blue-50 text-blue-800 hover:bg-blue-100' : 'text-slate-400 hover:bg-slate-50'}`}
                              >
                                {count || '—'}
                              </button>
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="p-8 text-center text-sm text-slate-500">Add an active product area and priority to build the map.</p>}
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Capabilities</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {selectedCell
                    ? `${data.components.find((item) => item.id === selectedCell.componentId)?.name ?? ''} × ${data.attributes.find((item) => item.id === selectedCell.attributeId)?.name ?? ''}`
                    : 'Explore the capabilities connected to this product.'}
                </p>
              </div>
              {editingMap && <button type="button" onClick={() => setCapabilityEditor(null)} className={buttonClass()}>+ Add Capability</button>}
            </div>
            {selectedCapabilities.length ? (
              <div className="space-y-3">
                {selectedCapabilities.map((capability) => (
                  <article key={capability.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <button type="button" onClick={() => setSelectedCapabilityId(capability.id)} className="min-w-0 text-left">
                      <h3 className="font-semibold text-slate-900">{capability.name}</h3>
                      <p className="mt-1 text-sm leading-5 text-slate-600">{capability.description}</p>
                    </button>
                    <div className="flex shrink-0 gap-2">
                      {!editingMap && <button type="button" onClick={() => setSelectedCapabilityId(capability.id)} className={buttonClass()}>View Details</button>}
                      {editingMap && <button type="button" onClick={() => setCapabilityEditor(capability)} className={buttonClass()}>Edit</button>}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
                {selectedCell ? 'No capabilities are connected to this intersection yet.' : 'No capabilities are defined for this product yet.'}
              </p>
            )}
          </section>

          {editingMap && (
            <div className="grid gap-4 lg:grid-cols-2">
              <EntityList
                title="Attributes"
                items={data.attributes}
                onAdd={() => setAttributeEditor(null)}
                onEdit={(item) => setAttributeEditor(item)}
              />
              <EntityList
                title="Components"
                items={data.components}
                onAdd={() => setComponentEditor(null)}
                onEdit={(item) => setComponentEditor(item)}
              />
            </div>
          )}
        </section>

        <aside className="space-y-5">
          <section className="min-h-56 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Capability Details</h2>
            {selectedCapability ? (
              <div className="mt-4">
                <h3 className="text-base font-bold text-slate-900">{selectedCapability.name}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{selectedCapability.description}</p>
                <h4 className="mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">Expected Business Outcome</h4>
                <p className="mt-1 text-sm leading-6 text-slate-700">{selectedCapability.expectedOutcome || 'No expected outcome has been added.'}</p>
                <h4 className="mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">Related Priorities & Product Areas</h4>
                <div className="mt-2 flex flex-wrap gap-2">
                  {selectedCapability.connections.map((connection) => (
                    <span key={`${connection.componentId}-${connection.attributeId}`} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">
                      {data.components.find((item) => item.id === connection.componentId)?.name} × {data.attributes.find((item) => item.id === connection.attributeId)?.name}
                    </span>
                  ))}
                  {!selectedCapability.connections.length && <span className="text-sm text-slate-500">No map connections.</span>}
                </div>
                {editingMap && <button type="button" onClick={() => setCapabilityEditor(selectedCapability)} className={`mt-4 ${buttonClass()}`}>Edit Capability</button>}
              </div>
            ) : (
              <p className="mt-3 text-sm leading-6 text-slate-600">Select a capability to see its outcome, connections, and related work.</p>
            )}
          </section>
          <section className="min-h-56 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Risk &amp; Mission Context</h2>
            {selectedCapability ? (
              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <StatusBadge warning={!relatedRisks.length || relatedRisks.some((risk) => risk.status !== 'Assessed')}>
                    {relatedRisks.some((risk) => risk.status === 'Requires Review')
                      ? 'Requires Review'
                      : relatedRisks.length && relatedRisks.every((risk) => risk.status === 'Assessed')
                        ? 'Assessed'
                        : 'Not Assessed'}
                  </StatusBadge>
                  <button
                    type="button"
                    onClick={() => setRiskEditor({
                      statement: '',
                      businessImpact: '',
                      likelihood: '',
                      rationale: '',
                      attributeId: selectedCapability.connections[0]?.attributeId ?? '',
                      componentId: selectedCapability.connections[0]?.componentId ?? '',
                      capabilityId: selectedCapability.id,
                      status: 'Not Assessed'
                    })}
                    className="text-sm font-semibold text-blue-700 hover:text-blue-900"
                  >
                    Assess Risk
                  </button>
                </div>
                {relatedRisks.map((risk) => (
                  <p key={risk.id} className="rounded-lg bg-slate-50 p-3 text-sm leading-5 text-slate-700">{risk.statement}</p>
                ))}
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Linked Missions</h3>
                  {linkedMissions.length ? (
                    <ul className="mt-2 space-y-2">
                      {linkedMissions.map((mission) => (
                        <li key={mission.id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                          <span className="min-w-0 text-sm font-medium text-slate-800">{mission.title}</span>
                          <button type="button" onClick={() => setMissionDetails(mission)} className="shrink-0 text-xs font-semibold text-blue-700">View Mission</button>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-1 text-sm text-slate-500">No missions are linked to this capability.</p>}
                  <button type="button" onClick={() => setMissionEditor({ capabilityId: selectedCapability.id })} className={`mt-3 ${buttonClass()}`}>+ Create Mission</button>
                </div>
                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <button type="button" onClick={onOpenRisk} className="text-sm font-semibold text-blue-700 hover:text-blue-900">View Risk Assessments</button>
                  <button type="button" onClick={onOpenMissions} className="text-sm font-semibold text-blue-700 hover:text-blue-900">View Missions</button>
                </div>
              </div>
            ) : <p className="mt-3 text-sm leading-6 text-slate-600">Risk assessments and linked missions appear here after you select a capability.</p>}
          </section>
        </aside>
      </div>
      <p className="mt-5 text-xs text-slate-500">Planning changes are saved to the PostgreSQL workspace.</p>
      <ErrorNotice message={error} />

      {attributeEditor !== undefined && (
        <AttributeComponentEditor
          kind="attribute"
          initial={attributeEditor ?? undefined}
          relatedCount={attributeEditor ? data.capabilities.reduce((total, capability) => total + capability.connections.filter((connection) => connection.attributeId === attributeEditor.id).length, 0) : 0}
          onClose={() => setAttributeEditor(undefined)}
          onSave={(value) => {
            if ('businessImportance' in value) requestEntityChange('attribute', value)
          }}
        />
      )}
      {componentEditor !== undefined && (
        <AttributeComponentEditor
          kind="component"
          initial={componentEditor ?? undefined}
          relatedCount={componentEditor ? data.capabilities.reduce((total, capability) => total + capability.connections.filter((connection) => connection.componentId === componentEditor.id).length, 0) : 0}
          onClose={() => setComponentEditor(undefined)}
          onSave={(value) => {
            if (!('businessImportance' in value)) requestEntityChange('component', value)
          }}
        />
      )}
      {capabilityEditor !== undefined && (
        <CapabilityEditor
          initial={capabilityEditor ?? undefined}
          attributes={data.attributes}
          components={data.components}
          relatedWorkCount={capabilityEditor
            ? data.risks.filter((risk) => risk.capabilityId === capabilityEditor.id).length +
              data.missions.filter((mission) => mission.capabilityIds.includes(capabilityEditor.id)).length
            : 0}
          onClose={() => setCapabilityEditor(undefined)}
          onSave={requestCapabilitySave}
        />
      )}
      {pendingCapability && (
        <Modal title="Do these connections still make sense?" description="Changes apply to future explorations. Past and active sessions keep their original information and scope." onClose={() => setPendingCapability(null)}>
          <div className="space-y-4 p-6">
            <p className="text-sm leading-6 text-slate-700">
              {pendingCapability.name} will be {data.capabilities.some((item) => item.id === pendingCapability.id) ? 'updated' : 'added'}.
              {' '}Linked missions, if any, will be marked Review Required so their scope can be confirmed before future exploration.
            </p>
            <p className="text-sm text-slate-600">{data.missions.filter((mission) => mission.capabilityIds.includes(pendingCapability.id)).length} mission(s) may need review.</p>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => { setPendingCapability(null); setCapabilityEditor(pendingCapability) }} className={buttonClass()}>Back to Editing</button>
              <button type="button" onClick={() => commitCapability(pendingCapability)} className={buttonClass(true)}>Confirm Changes</button>
            </div>
          </div>
        </Modal>
      )}
      {pendingEntityChange && (
        <Modal
          title="Review product map changes"
          description="Check the impact before updating this product map. Historical and active exploration sessions keep their original snapshots."
          onClose={() => setPendingEntityChange(null)}
        >
          <div className="space-y-4 p-6">
            <p className="text-sm leading-6 text-slate-700">
              {pendingEntityChange.kind === 'attribute' ? 'Priority' : 'Product area'} <strong>{pendingEntityChange.value.name}</strong> will be updated.
            </p>
            <p className="text-sm text-slate-600">
              {data.capabilities.filter((capability) => capability.connections.some((connection) =>
                pendingEntityChange.kind === 'attribute'
                  ? connection.attributeId === pendingEntityChange.value.id
                  : connection.componentId === pendingEntityChange.value.id
              )).length} capability connection(s) may affect linked missions. Affected missions will be marked Review Required.
            </p>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setPendingEntityChange(null)} className={buttonClass()}>Cancel</button>
              <button type="button" onClick={applyEntityChange} className={buttonClass(true)}>Confirm Changes</button>
            </div>
          </div>
        </Modal>
      )}
      {riskEditor && (
        <RiskEditor
          initial={riskEditor}
          attributes={data.attributes}
          components={data.components}
          capabilities={data.capabilities}
          onClose={() => setRiskEditor(null)}
          onSave={saveRisk}
        />
      )}
      {missionEditor && (
        <MissionEditor
          requiredCapabilityId={missionEditor.capabilityId}
          capabilities={data.capabilities}
          onClose={() => setMissionEditor(null)}
          onSave={saveMission}
        />
      )}
      {missionDetails && (
        <MissionDetails
          mission={missionDetails}
          capabilities={data.capabilities}
          onClose={() => setMissionDetails(null)}
          onUpdate={saveMissionUpdate}
        />
      )}
    </>
  )
}

function EntityList<T extends MapAttribute | MapComponent>({
  title,
  items,
  onAdd,
  onEdit
}: {
  title: string
  items: T[]
  onAdd: () => void
  onEdit: (item: T) => void
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold text-slate-900">{title}</h2>
        <button type="button" onClick={onAdd} className="text-sm font-semibold text-blue-700 hover:text-blue-900">+ Add {title.slice(0, -1)}</button>
      </div>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 ${item.active ? 'bg-slate-50' : 'bg-slate-100 text-slate-400'}`}>
            <span className="text-sm font-medium">{item.name}{!item.active && ' (inactive)'}</span>
            <button type="button" onClick={() => onEdit(item)} className="text-sm font-semibold text-blue-700">Edit</button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function RiskAssessmentView({ product }: ProductViewProps) {
  const { data, save, error } = useWorkspaceData(product)
  const [editor, setEditor] = useState<RiskDraft | null | undefined>(undefined)
  const activeAttributes = data.attributes.filter((item) => item.active)
  const activeComponents = data.components.filter((item) => item.active)
  const activeCapabilities = data.capabilities.filter((item) => item.active)

  const saveRisk = (risk: RiskAssessment) => {
    save({ ...data, risks: data.risks.some((item) => item.id === risk.id)
      ? data.risks.map((item) => item.id === risk.id ? risk : item)
      : [...data.risks, risk] })
    setEditor(undefined)
  }

  return (
    <>
      <div className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Plan</p>
          <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-[42px]">What could go wrong?</h1>
          <p className="mt-2 max-w-3xl text-base leading-6 text-slate-600">Record business uncertainties that could prevent {product.name} from working as expected.</p>
        </div>
        <button type="button" onClick={() => setEditor(null)} className={buttonClass(true)}>+ Add Risk Assessment</button>
      </div>
      <div className="space-y-4">
        {data.risks.length ? data.risks.map((risk) => {
          const attribute = data.attributes.find((item) => item.id === risk.attributeId)
          const component = data.components.find((item) => item.id === risk.componentId)
          const capability = data.capabilities.find((item) => item.id === risk.capabilityId)
          return (
            <article key={risk.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <StatusBadge warning={risk.status !== 'Assessed'}>{risk.status}</StatusBadge>
                  <h2 className="mt-3 text-lg font-bold leading-7 text-slate-900">{risk.statement}</h2>
                  <p className="mt-2 leading-6 text-slate-700">{risk.businessImpact}</p>
                  {risk.likelihood && <p className="mt-3 text-sm text-slate-600"><strong>Likelihood:</strong> {risk.likelihood}</p>}
                  <p className="mt-2 text-sm leading-6 text-slate-600"><strong>Rationale:</strong> {risk.rationale}</p>
                  {(attribute || component || capability) && (
                    <p className="mt-3 text-sm font-medium text-blue-800">
                      {[attribute?.name, component?.name, capability?.name].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
                <button type="button" onClick={() => setEditor(risk)} className={buttonClass()}>Edit Assessment</button>
              </div>
            </article>
          )
        }) : (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <h2 className="text-lg font-bold text-slate-900">No risk assessments yet</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">Capture qualitative uncertainty, the business impact, and the product areas or capabilities involved.</p>
            <button type="button" onClick={() => setEditor(null)} className={`mt-5 ${buttonClass(true)}`}>Add Risk Assessment</button>
          </section>
        )}
      </div>
      <p className="mt-5 text-xs text-slate-500">Risk assessments use qualitative likelihood; no numerical score is inferred.</p>
      <ErrorNotice message={error} />
      {editor !== undefined && (
        <RiskEditor
          initial={editor ?? undefined}
          attributes={activeAttributes}
          components={activeComponents}
          capabilities={activeCapabilities}
          onClose={() => setEditor(undefined)}
          onSave={saveRisk}
        />
      )}
    </>
  )
}

export function MissionsView({
  product,
  onOpenMap
}: ProductViewProps & { onOpenMap: () => void }) {
  const { data, save, error } = useWorkspaceData(product)
  const [query, setQuery] = useState('')
  const [selectedMission, setSelectedMission] = useState<Mission | null>(null)
  const visibleMissions = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase()
    return data.missions.filter((mission) => {
      const capabilityNames = data.capabilities
        .filter((capability) => mission.capabilityIds.includes(capability.id))
        .map((capability) => capability.name)
      return `${mission.title} ${mission.question} ${capabilityNames.join(' ')}`
        .toLocaleLowerCase()
        .includes(normalized)
    })
  }, [data.capabilities, data.missions, query])
  const activeCapabilities = data.capabilities.filter((capability) => capability.active)

  const updateMission = (mission: Mission) => {
    save({ ...data, missions: data.missions.map((item) => item.id === mission.id ? mission : item) })
    setSelectedMission(mission)
  }

  return (
    <>
      <div className="mb-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Plan</p>
          <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-[42px]">Missions</h1>
          <p className="mt-2 max-w-3xl text-base leading-6 text-slate-600">Give your explorations a clear question and a practical scope. To create a mission, start from a capability in the product map.</p>
        </div>
        <button type="button" onClick={onOpenMap} className={buttonClass()}>Open Product Map</button>
      </div>
      <label className="mb-5 block max-w-lg text-sm font-semibold text-slate-700">
        Search missions
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by title or question" className={fieldClass()} />
      </label>
      {visibleMissions.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {visibleMissions.map((mission) => {
            const linkedCapabilities = activeCapabilities.filter((capability) => mission.capabilityIds.includes(capability.id))
            return (
              <article key={mission.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-bold leading-6 text-slate-900">{mission.title}</h2>
                  <StatusBadge warning={mission.reviewRequired}>{mission.reviewRequired ? 'Review Required' : mission.status}</StatusBadge>
                </div>
                {mission.reviewRequired && (
                  <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-900">A linked capability has changed. Review this mission before future exploration.</p>
                )}
                <p className="mt-3 text-sm leading-6 text-slate-700">{mission.question}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {linkedCapabilities.map((capability) => <span key={capability.id} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">{capability.name}</span>)}
                  {!linkedCapabilities.length && <span className="text-xs text-slate-500">No linked capabilities</span>}
                </div>
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <p className="text-sm text-slate-500">{mission.sessions.length} previous {mission.sessions.length === 1 ? 'session' : 'sessions'}</p>
                  <button type="button" onClick={() => setSelectedMission(mission)} className={buttonClass()}>Open Mission</button>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <h2 className="text-lg font-bold text-slate-900">{query ? 'No matching missions' : 'No missions yet'}</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">
            {query ? 'Try another title or exploration question.' : 'Select a capability in the product map to create a mission with the right context.'}
          </p>
          {!query && <button type="button" onClick={onOpenMap} className={`mt-5 ${buttonClass(true)}`}>Open Product Map</button>}
        </section>
      )}
      <p className="mt-5 text-xs text-slate-500">Mission Notes are part of the charter. Debriefs are recorded as session observations in Explore.</p>
      <ErrorNotice message={error} />
      {selectedMission && (
        <MissionDetails
          mission={selectedMission}
          capabilities={data.capabilities}
          onClose={() => setSelectedMission(null)}
          onUpdate={updateMission}
        />
      )}
    </>
  )
}
