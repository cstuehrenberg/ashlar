import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { loadPlanningWorkspace, MissionsView, ProductMapView, RiskAssessmentView } from './plan-views'
import { apiRequest, readApiError } from './api'
import {
  DebriefsView,
  ExploreHome,
  ExplorationSessionsView,
  FutureEnterpriseView,
  MissionQueueView,
  ReleasesView,
  type ExplorePageId,
  type ExploreProduct
} from './explore-views'
import './App.css'

interface Product {
  id: string
  name: string
  description: string
  teamName: string
  status: string
  rowVersion: string | number
  createdAt: string
  updatedAt: string
  attributes: string[]
  components: string[]
  capabilities: string[]
}

type ProductElementType = 'attributes' | 'components' | 'capabilities'
type ProductFormValues = Pick<Product, 'name' | 'description' | 'teamName'> & {
  status?: string
  changeReason?: string
}
type Page =
  | 'products'
  | 'overview'
  | 'map'
  | 'risk-assessment'
  | 'missions'
  | 'explore'
  | 'releases'
  | 'mission-queue'
  | 'sessions'
  | 'debriefs'
  | 'learn'
type SortOrder = 'default' | 'name' | 'updated'
type WorkspaceStage = 'plan' | 'explore' | 'learn'
type IconName =
  | 'menu'
  | 'cube'
  | 'home'
  | 'layers'
  | 'grid'
  | 'shield'
  | 'target'
  | 'flag'
  | 'clock'
  | 'file'
  | 'compass'
  | 'sparkles'
  | 'help'
  | 'plus'
  | 'search'
  | 'sort'
  | 'arrow'
  | 'box'
  | 'receipt'
  | 'headset'
  | 'check'
  | 'close'
  | 'edit'
  | 'chevron'
  | 'external'

const API_URL = '/api'
const selectedProductStorageKey = 'ashlar.selectedProduct'
const elementTypes: ProductElementType[] = ['attributes', 'components', 'capabilities']

const pageLabels: Record<Page, string> = {
  products: 'Products',
  overview: 'Overview',
  map: 'Product Map',
  'risk-assessment': 'Risk Assessment',
  missions: 'Missions',
  explore: 'Explore',
  releases: 'Releases',
  'mission-queue': 'Mission Queue',
  sessions: 'Exploration Sessions',
  debriefs: 'Debriefs',
  learn: 'Learn'
}

const sidebarGroups: { stage: WorkspaceStage; items: { id: Page; icon: IconName; external?: boolean }[] }[] = [
  {
    stage: 'plan',
    items: [
      { id: 'products', icon: 'cube' },
      { id: 'map', icon: 'grid' },
      { id: 'risk-assessment', icon: 'shield' },
      { id: 'missions', icon: 'target' }
    ]
  },
  {
    stage: 'explore',
    items: [
      { id: 'releases', icon: 'flag' },
      { id: 'mission-queue', icon: 'compass' },
      { id: 'sessions', icon: 'clock' },
      { id: 'debriefs', icon: 'file' }
    ]
  },
  { stage: 'learn', items: [{ id: 'learn', icon: 'sparkles', external: true }] }
]

function getWorkspaceStage(page: Page): WorkspaceStage {
  if (page === 'learn') return 'learn'
  if (page === 'explore' || page === 'releases' || page === 'mission-queue' || page === 'sessions' || page === 'debriefs') {
    return 'explore'
  }
  return 'plan'
}

function getStageLabel(stage: WorkspaceStage): string {
  return stage === 'plan' ? 'Plan' : stage === 'explore' ? 'Explore' : 'Learn'
}

function readStoredProductId(): string | null {
  try {
    const storedProduct = sessionStorage.getItem(selectedProductStorageKey)
    if (!storedProduct) return null

    const parsed: unknown = JSON.parse(storedProduct)
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'id' in parsed &&
      typeof parsed.id === 'string'
    ) {
      return parsed.id
    }
  } catch (error) {
    console.error('Unable to read the selected product from session storage:', error)
  }

  sessionStorage.removeItem(selectedProductStorageKey)
  return null
}

function isValidRowVersion(value: unknown): value is string | number {
  return (typeof value === 'string' && /^[1-9]\d*$/.test(value)) ||
    (typeof value === 'number' && Number.isSafeInteger(value) && value > 0)
}

function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    cube: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.7 7.5 4.2 7.5-4.2M12 12v8.5" /></>,
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
    grid: <><rect x="4" y="4" width="16" height="16" rx="1" /><path d="M4 10h16M10 4v16M15 10v10" /></>,
    shield: <><path d="M12 3 19 6v5c0 4.7-2.8 8-7 10-4.2-2-7-5.3-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></>,
    target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></>,
    flag: <><path d="M5 21V4" /><path d="M5 5c4-3 7 3 14 0v9c-7 3-10-3-14 0" /></>,
    clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></>,
    file: <><path d="M6 3.5h8l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" /><path d="M14 4v4h4M8 12h8M8 16h8" /></>,
    compass: <><circle cx="12" cy="12" r="9" /><path d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2Z" /></>,
    sparkles: <><path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3Z" /><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" /></>,
    help: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9a2.5 2.5 0 1 1 4.2 1.8c-1.1 1-1.8 1.4-1.8 3" /><path d="M12 17.5h.01" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    sort: <><path d="M4 6h16M7 12h10M10 18h4" /><path d="m18 9 2 2 2-2M20 11V4" /></>,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    box: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.7 7.5 4.2 7.5-4.2M12 12v9" /></>,
    receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
    headset: <><path d="M4 13v-2a8 8 0 0 1 16 0v2" /><path d="M4 13h3v6H6a2 2 0 0 1-2-2v-4ZM20 13h-3v6h1a2 2 0 0 0 2-2v-4Z" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    edit: <><path d="m14 5 5 5M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" /></>,
    chevron: <><path d="m7 10 5 5 5-5" /></>,
    external: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6" /></>
  }

  return (
    <svg
      aria-hidden="true"
      className={className}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  )
}

function ProductArtwork({ index }: { index: number }) {
  if (index % 3 === 1) {
    return (
      <div className="product-artwork artwork-ledger">
        <div className="art-grid" />
        <span className="art-plus art-plus-one">+</span>
        <span className="art-plus art-plus-two">+</span>
        <span className="art-icon"><Icon name="receipt" className="h-[18px] w-[18px]" /></span>
        <div className="invoice-art">
          <div className="invoice-lines"><i /><i /><i /><i /></div>
          <div className="invoice-dollar">$</div>
        </div>
        <span className="art-line art-line-one" />
        <span className="art-line art-line-two" />
      </div>
    )
  }

  if (index % 3 === 2) {
    return (
      <div className="product-artwork artwork-support">
        <div className="art-grid" />
        <span className="art-plus art-plus-one">+</span>
        <span className="art-icon"><Icon name="help" className="h-[18px] w-[18px]" /></span>
        <div className="support-art">
          <div className="support-art-toolbar"><i /><i /><i /></div>
          <div className="support-art-message"><i /><i /></div>
          <span className="support-art-check"><Icon name="check" className="h-3 w-3" /></span>
        </div>
        <span className="art-line art-line-one" />
        <span className="art-line art-line-two" />
      </div>
    )
  }

  return (
    <div className="product-artwork artwork-stockroom">
      <div className="art-grid" />
      <span className="art-plus art-plus-one">+</span>
      <span className="art-plus art-plus-two">+</span>
      <span className="art-icon"><Icon name="box" className="h-[18px] w-[18px]" /></span>
      <div className="isometric-cube">
        <div className="cube-top">
          <span /><span /><span /><span />
          <span /><span /><span /><span />
          <span /><span /><span /><span />
        </div>
        <div className="cube-front" />
        <div className="cube-side" />
      </div>
      <span className="art-line art-line-one" />
      <span className="art-line art-line-two" />
    </div>
  )
}

function BrandMark() {
  return (
    <svg aria-hidden="true" width="32" height="34" viewBox="0 0 32 34" fill="none">
      <path d="M16 1.5 30 9v16L16 32.5 2 25V9L16 1.5Z" fill="#3977F6" />
      <path d="m16 1.5 14 7.7-14 8L2 9.2 16 1.5Z" fill="#75A2FF" />
      <path d="M2 9.2 16 17.2v15.3L2 25V9.2Z" fill="#4B83F2" />
      <path d="m16 17.2 14-8V25l-14 7.5V17.2Z" fill="#2563EB" />
      <path d="m16 1.5 0 15.7M2 9.2l14 8 14-8M16 17.2v15.3" stroke="#EAF1FF" strokeWidth="1.2" />
    </svg>
  )
}

function Sidebar({
  page,
  mobileOpen,
  onNavigate,
  onClose
}: {
  page: Page
  mobileOpen: boolean
  onNavigate: (nextPage: Page) => void
  onClose: () => void
}) {
  const activePage = page === 'overview' ? 'products' : page
  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close workspace navigation"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-slate-950/40 md:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen w-60 shrink-0 flex-col bg-[#111b30] text-slate-300 transition-transform duration-200 md:static md:inset-auto md:z-auto md:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="flex h-20 shrink-0 items-center gap-3 border-b border-white/10 px-5">
          <BrandMark />
          <div className="leading-tight">
            <p className="text-[20px] font-bold tracking-tight text-white">Ashlar</p>
            <p className="mt-0.5 text-[10px] font-semibold tracking-[0.15em] text-slate-400">BY QUALESSA</p>
          </div>
        </div>
        <nav aria-label="Workspace sections" className="min-h-0 flex-1 overflow-y-auto px-3 py-6">
          {sidebarGroups.map((group) => (
            <section key={group.stage} className="mb-5 last:mb-0">
              <h2 className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                {getStageLabel(group.stage)}
              </h2>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const selected = activePage === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.id)
                        onClose()
                      }}
                      aria-current={selected ? 'page' : undefined}
                      className={`relative flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition ${
                        selected
                          ? 'bg-[#20385f] text-blue-50'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {selected && <span aria-hidden="true" className="absolute left-0 h-7 w-[3px] rounded-r bg-blue-500" />}
                      <Icon name={item.icon} className={`h-[18px] w-[18px] shrink-0 ${selected ? 'text-blue-200' : 'text-slate-400'}`} />
                      <span className="min-w-0 flex-1 truncate">{pageLabels[item.id]}</span>
                      {item.external && <Icon name="external" className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
        </nav>
        <div className="shrink-0 border-t border-white/10 px-5 py-5">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-slate-300">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-400" />
            Open-source MVP
          </div>
          <p className="mt-2 text-sm text-slate-400">Prototype workspace</p>
        </div>
      </aside>
    </>
  )
}

function StageNavigation({
  page,
  onNavigate
}: {
  page: Page
  onNavigate: (nextPage: Page) => void
}) {
  const activeStage = getWorkspaceStage(page)
  const stages: { id: 'products' | 'explore' | 'learn'; label: string; icon: IconName }[] = [
    { id: 'products', label: 'Plan', icon: 'layers' },
    { id: 'explore', label: 'Explore', icon: 'compass' },
    { id: 'learn', label: 'Learn', icon: 'sparkles' }
  ]

  return (
    <nav aria-label="Product stages" className="flex items-center rounded-xl bg-slate-100 p-1">
      {stages.map((stage) => (
        <button
          key={stage.id}
          type="button"
          onClick={() => onNavigate(stage.id)}
          aria-current={activeStage === (stage.id === 'products' ? 'plan' : stage.id) ? 'page' : undefined}
          className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2.5 text-sm font-semibold transition sm:gap-2 sm:px-4 ${
            activeStage === (stage.id === 'products' ? 'plan' : stage.id)
              ? 'bg-white text-blue-700 shadow-sm ring-1 ring-slate-200'
              : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
          }`}
        >
          <Icon name={stage.icon} className="h-[18px] w-[18px]" />
          <span className="hidden sm:inline">{stage.label}</span>
        </button>
      ))}
    </nav>
  )
}

function AppHeader({
  page,
  products,
  selectedProduct,
  onSelectProduct,
  onNavigate,
  onToggleSidebar
}: {
  page: Page
  products: Product[]
  selectedProduct: Product | null
  onSelectProduct: (product: Product | null) => void
  onNavigate: (nextPage: Page) => void
  onToggleSidebar: () => void
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="flex h-[72px] w-full items-center justify-between gap-2 px-4 sm:gap-5 sm:px-6 lg:px-10">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 md:hidden"
            aria-label="Open workspace navigation"
          >
            <Icon name="menu" />
          </button>
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 sm:h-10 sm:w-10 sm:rounded-xl">
              <Icon name="cube" className="h-6 w-6" />
            </div>
            <label className="min-w-0 leading-tight">
              <span className="hidden text-[11px] font-medium text-slate-500 sm:block">Current Product</span>
              <span className="relative flex items-center gap-1">
                <select
                  aria-label="Current Product"
                  value={selectedProduct?.id ?? ''}
                  onChange={(event) => {
                    const product = products.find((item) => item.id === event.target.value)
                    onSelectProduct(product ?? null)
                  }}
                  className="max-w-[112px] cursor-pointer appearance-none truncate bg-transparent pr-5 text-sm font-semibold text-slate-900 outline-none sm:max-w-[170px]"
                >
                  <option value="">Choose a product</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>{product.name}</option>
                  ))}
                </select>
                <Icon name="chevron" className="pointer-events-none absolute right-0 h-4 w-4 text-slate-500" />
              </span>
            </label>
          </div>
        </div>

        <StageNavigation page={page} onNavigate={onNavigate} />

        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 sm:gap-2 sm:px-3"
        >
          <Icon name="help" className="h-[18px] w-[18px]" />
          <span className="hidden sm:inline">Help</span>
        </button>
      </div>
    </header>
  )
}

function Breadcrumb({
  page,
  onNavigate
}: {
  page: Page
  onNavigate: (nextPage: Page) => void
}) {
  const isProducts = page === 'products'
  const isProductDetail = page === 'overview' || page === 'map'
  const workspaceStage = getWorkspaceStage(page)
  const stagePage = workspaceStage === 'plan' ? 'products' : workspaceStage
  return (
    <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-2 text-sm text-slate-500">
      <button
        type="button"
        onClick={() => onNavigate('products')}
        aria-label="Workspace home"
        className="rounded p-1 hover:bg-slate-200/70 hover:text-slate-800"
      >
        <Icon name="home" className="h-[17px] w-[17px]" />
      </button>
      <span aria-hidden="true">›</span>
      {isProducts ? (
        <>
          <button type="button" onClick={() => onNavigate('products')} className="hover:text-slate-900">Plan</button>
          <span aria-hidden="true">›</span>
          <span className="font-semibold text-slate-800">Products</span>
        </>
      ) : isProductDetail ? (
        <>
          <button type="button" onClick={() => onNavigate('products')} className="hover:text-slate-900">Plan</button>
          <span aria-hidden="true">›</span>
          <button type="button" onClick={() => onNavigate('products')} className="hover:text-slate-900">Products</button>
          <span aria-hidden="true">›</span>
          <span className="font-semibold text-slate-800">{pageLabels[page]}</span>
        </>
      ) : page === 'explore' || page === 'learn' ? (
        <span className="font-semibold text-slate-800">{getStageLabel(workspaceStage)}</span>
      ) : (
        <>
          <button type="button" onClick={() => onNavigate(stagePage)} className="hover:text-slate-900">
            {getStageLabel(workspaceStage)}
          </button>
          <span aria-hidden="true">›</span>
          <span className="font-semibold text-slate-800">{pageLabels[page]}</span>
        </>
      )}
    </nav>
  )
}

function ProductCard({
  product,
  index,
  onOpen,
  onEdit
}: {
  product: Product
  index: number
  onOpen: (product: Product) => void
  onEdit: (product: Product) => void
}) {
  const counts = elementTypes.map((type) => product[type].length)
  const isReady = counts.every((count) => count > 0)
  return (
    <article className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md">
      <ProductArtwork index={index} />
      <div className="p-5">
        <div className="mb-2 flex items-start justify-between gap-3">
          <h2 className="text-[19px] font-bold tracking-tight text-slate-900">{product.name}</h2>
          <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
            isReady ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
          }`}>
            <span className={`h-1.5 w-1.5 rounded-full ${isReady ? 'bg-emerald-600' : 'bg-amber-500'}`} />
            {isReady ? 'Ready to explore' : 'Setup in progress'}
          </span>
        </div>
        <p className="min-h-[42px] text-sm leading-6 text-slate-600">{product.description}</p>
        <div className="my-4 grid grid-cols-3 divide-x divide-slate-200 rounded-lg border border-slate-100 bg-slate-50/80 py-3.5">
          {elementTypes.map((type, metricIndex) => (
            <div key={type} className="px-3 text-center">
              <p className="text-lg font-bold leading-6 text-slate-900">{counts[metricIndex]}</p>
              <p className="text-xs font-medium capitalize text-slate-500">{type}</p>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onOpen(product)}
            className={`inline-flex h-11 flex-1 items-center justify-between rounded-lg border px-3 text-sm font-semibold transition ${
              isReady
                ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                : 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
            }`}
          >
            {isReady ? 'Open Product' : 'Continue Setup'}
            <Icon name="arrow" className="h-[18px] w-[18px]" />
          </button>
          {!isReady && (
            <button
              type="button"
              onClick={() => onOpen(product)}
              aria-label={`Open ${product.name}`}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
            >
              <Icon name="external" className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onEdit(product)}
            aria-label={`Edit ${product.name}`}
            title="Edit product"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
          >
            <Icon name="edit" className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  )
}

function ProductDirectory({
  products,
  loading,
  error,
  onRetry,
  onCreate,
  onOpen,
  onEdit,
  onOpenMap
}: {
  products: Product[]
  loading: boolean
  error: string | null
  onRetry: () => void
  onCreate: () => void
  onOpen: (product: Product) => void
  onEdit: (product: Product) => void
  onOpenMap: () => void
}) {
  const [query, setQuery] = useState('')
  const [sortOrder, setSortOrder] = useState<SortOrder>('default')

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    const filtered = products.filter((product) =>
      `${product.name} ${product.description} ${product.teamName}`.toLocaleLowerCase().includes(normalizedQuery)
    )
    if (sortOrder === 'name') return filtered.sort((a, b) => a.name.localeCompare(b.name))
    if (sortOrder === 'updated') {
      return filtered.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    }
    return filtered
  }, [products, query, sortOrder])

  return (
    <>
      <div className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Plan with purpose</p>
          <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-[42px]">Your Products</h1>
          <p className="mt-2 text-base text-slate-600">Choose a product to continue exploring, or create a new one.</p>
        </div>
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200"
        >
          <Icon name="plus" className="h-[18px] w-[18px]" />
          Create New Product
        </button>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-semibold text-slate-700" aria-live="polite">
          {loading ? 'Loading products…' : `${visibleProducts.length} ${visibleProducts.length === 1 ? 'product' : 'products'}`}
        </p>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <label className="relative flex min-w-0 flex-1 items-center sm:w-52">
            <span className="sr-only">Search products</span>
            <Icon name="search" className="pointer-events-none absolute left-3 h-[17px] w-[17px] text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search products..."
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
            />
          </label>
          <label className="relative flex items-center sm:w-48">
            <span className="sr-only">Sort products</span>
            <Icon name="sort" className="pointer-events-none absolute left-3 h-[17px] w-[17px] text-slate-500" />
            <select
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as SortOrder)}
              className="h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-10 pr-9 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
            >
              <option value="default">Sort by</option>
              <option value="name">Name A–Z</option>
              <option value="updated">Recently updated</option>
            </select>
            <Icon name="chevron" className="pointer-events-none absolute right-3 h-4 w-4 text-slate-500" />
          </label>
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center">
          <h2 className="font-semibold text-red-900">We couldn’t load your products</h2>
          <p className="mt-1 text-sm text-red-800">{error}</p>
          <button type="button" onClick={onRetry} className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800">
            Try again
          </button>
        </div>
      ) : loading ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3" aria-label="Loading products">
          {[0, 1].map((item) => <div key={item} className="h-[300px] animate-pulse rounded-xl border border-slate-200 bg-white" />)}
        </div>
      ) : visibleProducts.length ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visibleProducts.map((product, index) => (
            <ProductCard key={product.id} product={product} index={index} onOpen={onOpen} onEdit={onEdit} />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Icon name="cube" className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900">{query ? 'No matching products' : 'No products yet'}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
            {query ? 'Try another search, or clear the search field.' : 'Create your first product to begin mapping its attributes, components, and capabilities.'}
          </p>
          {!query && (
            <button type="button" onClick={onCreate} className="mt-5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
              Create New Product
            </button>
          )}
        </div>
      )}

      {!error && !loading && products.length > 0 && (
        <section className="product-map-callout mt-7 overflow-hidden rounded-xl border border-blue-100 bg-blue-50/70">
          <div className="flex min-h-[132px]">
            <div className="flex min-w-0 flex-1 items-start gap-4 px-5 py-5 sm:px-6">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-white text-blue-700">
                <Icon name="grid" className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900">Start with a product map</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Connect what matters, the parts of your product, and what people should be able to do.
                </p>
                <button
                  type="button"
                  onClick={onOpenMap}
                  className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900"
                >
                  Explore the Product Map
                  <Icon name="arrow" className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="map-illustration hidden sm:block" aria-hidden="true">
              <div className="map-illustration-grid">
                {Array.from({ length: 9 }, (_, index) => <span key={index} />)}
              </div>
              <svg className="map-illustration-links" viewBox="0 0 160 100" fill="none">
                <path d="M37 24h42v28h38v25" />
                <path d="M79 52v26h-28" />
                <circle cx="79" cy="52" r="3.5" />
                <circle cx="117" cy="77" r="3.5" />
                <circle cx="51" cy="78" r="3.5" />
              </svg>
            </div>
          </div>
        </section>
      )}
      {!error && !loading && products.length > 0 && (
        <div className="mt-6 flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-slate-500">Product edits are saved to the database. Product map additions remain in this session.</p>
          <button
            type="button"
            onClick={() => onOpen(products[0])}
            className="inline-flex items-center gap-2 font-semibold text-blue-700 hover:text-blue-900"
          >
            <Icon name="external" className="h-4 w-4" />
            Open Existing Product
          </button>
        </div>
      )}
    </>
  )
}

function ProductOverview({
  product,
  onBack,
  onOpenMap,
  onEdit
}: {
  product: Product
  onBack: () => void
  onOpenMap: () => void
  onEdit: (product: Product) => void
}) {
  const counts = elementTypes.map((type) => product[type].length)
  return (
    <>
      <div className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Plan / Product Overview</p>
          <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-[42px]">{product.name}</h1>
          <p className="mt-2 max-w-2xl text-base text-slate-600">{product.description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onBack} className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            All Products
          </button>
          <button type="button" onClick={() => onEdit(product)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <Icon name="edit" className="h-4 w-4" />
            Edit Product
          </button>
          <button type="button" onClick={onOpenMap} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
            <Icon name="layers" className="h-[17px] w-[17px]" />
            Open Product Map
          </button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Business Purpose</h2>
          <p className="mt-3 leading-7 text-slate-600">{product.description}</p>
          <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            {counts.every((count) => count > 0) ? 'Ready to explore' : 'Setup in progress'}
          </span>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Product at a Glance</h2>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {elementTypes.map((type, index) => (
              <div key={type} className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs font-medium capitalize text-slate-500">{type}</p>
                <strong className="mt-1 block text-2xl text-slate-900">{counts[index]}</strong>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}

function ProductFormModal({
  product,
  onClose,
  onSubmit
}: {
  product?: Product
  onClose: () => void
  onSubmit: (values: ProductFormValues) => Promise<void>
}) {
  const [name, setName] = useState(product?.name ?? '')
  const [description, setDescription] = useState(product?.description ?? '')
  const [teamName, setTeamName] = useState(product?.teamName ?? '')
  const [status, setStatus] = useState(product?.status ?? 'Active')
  const [changeReason, setChangeReason] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim() || !description.trim() || !teamName.trim()) {
      setError('Complete each field before creating the product.')
      return
    }

    setIsSubmitting(true)
    setError('')
    try {
      const values: ProductFormValues = {
        name: name.trim(),
        description: description.trim(),
        teamName: teamName.trim()
      }
      if (product) {
        values.status = status.trim()
        if (changeReason.trim()) values.changeReason = changeReason.trim()
      }
      await onSubmit(values)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to save product.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose()
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="product-form-heading" className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-700">Product setup</p>
            <h2 id="product-form-heading" className="mt-1 text-xl font-bold text-slate-900">{product ? 'Edit Product' : 'Create New Product'}</h2>
          </div>
          <button type="button" onClick={onClose} disabled={isSubmitting} aria-label="Close dialog" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50">
            <Icon name="close" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4 p-6">
          <label className="block text-sm font-semibold text-slate-700">
            Product name
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={255} required className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100" />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Description
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} required className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100" />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Team name
            <input value={teamName} onChange={(event) => setTeamName(event.target.value)} maxLength={255} required className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100" />
          </label>
          {product && (
            <>
              <label className="block text-sm font-semibold text-slate-700">
                Status
                <input value={status} onChange={(event) => setStatus(event.target.value)} maxLength={50} required className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Reason for change <span className="font-normal text-slate-500">(optional)</span>
                <input value={changeReason} onChange={(event) => setChangeReason(event.target.value)} maxLength={500} className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100" />
              </label>
            </>
          )}
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} disabled={isSubmitting} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">
              {isSubmitting ? 'Saving…' : product ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default function App() {
  const [products, setProducts] = useState<Product[]>([])
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [page, setPage] = useState<Page>('products')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [createReleaseRequested, setCreateReleaseRequested] = useState(false)
  const acknowledgeReleaseCreationRequest = useCallback(() => setCreateReleaseRequested(false), [])
  const exploreProducts = useMemo<ExploreProduct[]>(() => products.map((product) => ({
    id: product.id,
    name: product.name,
    description: product.description,
    attributes: product.attributes,
    components: product.components,
    capabilities: product.capabilities
  })), [products])

  const loadProducts = useCallback(async (signal?: AbortSignal, preferredId?: string) => {
    setLoading(true)
    try {
      const response = await fetch(`${API_URL}/products`, { signal })
      if (!response.ok) throw new Error('The product service returned an error. Please try again.')
      const data: unknown = await response.json()
      if (!Array.isArray(data)) throw new Error('The product service returned an invalid response.')

      const validProducts = data.filter((item): item is Product =>
        typeof item === 'object' &&
        item !== null &&
        'id' in item && typeof item.id === 'string' &&
        'name' in item && typeof item.name === 'string' &&
        'description' in item && typeof item.description === 'string' &&
        'teamName' in item && typeof item.teamName === 'string' &&
        'status' in item && typeof item.status === 'string' &&
        'rowVersion' in item && isValidRowVersion(item.rowVersion) &&
        'createdAt' in item && typeof item.createdAt === 'string' &&
        'updatedAt' in item && typeof item.updatedAt === 'string' &&
        'attributes' in item && Array.isArray(item.attributes) && item.attributes.every((value: unknown) => typeof value === 'string') &&
        'components' in item && Array.isArray(item.components) && item.components.every((value: unknown) => typeof value === 'string') &&
        'capabilities' in item && Array.isArray(item.capabilities) && item.capabilities.every((value: unknown) => typeof value === 'string')
      )
      if (validProducts.length !== data.length) {
        throw new Error('The product service returned one or more invalid products.')
      }

      await Promise.all(validProducts.map((product) => loadPlanningWorkspace(product.id, signal)))
      if (signal?.aborted) return
      setProducts(validProducts)
      setLoadError(null)
      const savedId = readStoredProductId()
      const current = validProducts.find((product) => product.id === (preferredId ?? savedId))
        ?? validProducts[0]
        ?? null
      setSelectedProduct(current)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      console.error('Error fetching products:', error)
      setLoadError(error instanceof Error ? error.message : 'Unable to load products.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void loadProducts(controller.signal)
    return () => controller.abort()
  }, [loadProducts])

  useEffect(() => {
    if (selectedProduct) {
      sessionStorage.setItem(selectedProductStorageKey, JSON.stringify(selectedProduct))
    } else {
      sessionStorage.removeItem(selectedProductStorageKey)
    }
  }, [selectedProduct])

  const createProduct = async (product: Pick<Product, 'name' | 'description' | 'teamName'>) => {
    const response = await apiRequest(`${API_URL}/products`, {
      method: 'POST',
    }, product)
    if (!response.ok) {
      const message = await readApiError(response, 'Failed to create product. Please try again.')
      throw new Error(message)
    }

    const createdProduct: unknown = await response.json()
    const createdId = typeof createdProduct === 'object' && createdProduct !== null &&
      'id' in createdProduct && typeof createdProduct.id === 'string'
      ? createdProduct.id
      : undefined
    await loadProducts(undefined, createdId)
    setShowCreateForm(false)
  }

  const updateProduct = async (product: Product, changes: ProductFormValues) => {
    const response = await apiRequest(`${API_URL}/products/${product.id}/changes`, {
      method: 'POST',
    }, { ...changes, rowVersion: product.rowVersion })
    const result: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      if (response.status === 409) {
        throw new Error('This product changed after you opened it. Reload it before trying to save again.')
      }
      const message = await readApiError(response, 'Failed to save product changes. Please try again.')
      throw new Error(message)
    }

    const updatedProductId = typeof result === 'object' && result !== null &&
      'productId' in result && typeof result.productId === 'string'
      ? result.productId
      : undefined
    if (!updatedProductId) {
      throw new Error('The product service returned an invalid update response.')
    }

    await loadProducts(undefined, updatedProductId)
    setEditingProduct(null)
  }

  const openProduct = (product: Product) => {
    setSelectedProduct(product)
    setPage('overview')
  }

  const navigate = (nextPage: Page) => {
    if ((nextPage === 'map' || nextPage === 'risk-assessment' || nextPage === 'missions') && !selectedProduct && products.length > 0) {
      setSelectedProduct(products[0])
    }
    setPage(nextPage)
    setSidebarOpen(false)
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        page={page}
        mobileOpen={sidebarOpen}
        onNavigate={navigate}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <AppHeader
          page={page}
          products={products}
          selectedProduct={selectedProduct}
          onSelectProduct={setSelectedProduct}
          onNavigate={navigate}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
        />
        <main id="main-content" className="mx-auto w-full max-w-[1240px] flex-1 px-5 pb-10 pt-7 sm:px-8 sm:pt-8 lg:px-10">
          <Breadcrumb page={page} onNavigate={navigate} />
          {page === 'products' && (
            <ProductDirectory
              products={products}
              loading={loading}
              error={loadError}
              onRetry={() => void loadProducts()}
              onCreate={() => setShowCreateForm(true)}
              onOpen={openProduct}
              onEdit={setEditingProduct}
              onOpenMap={() => navigate('map')}
            />
          )}
          {page === 'overview' && selectedProduct && (
            <ProductOverview
              product={selectedProduct}
              onBack={() => navigate('products')}
              onOpenMap={() => navigate('map')}
              onEdit={setEditingProduct}
            />
          )}
          {page === 'map' && selectedProduct && (
            <ProductMapView
              key={selectedProduct.id}
              product={selectedProduct}
              onOpenRisk={() => navigate('risk-assessment')}
              onOpenMissions={() => navigate('missions')}
            />
          )}
          {page === 'risk-assessment' && selectedProduct && (
            <RiskAssessmentView key={selectedProduct.id} product={selectedProduct} />
          )}
          {page === 'missions' && selectedProduct && (
            <MissionsView key={selectedProduct.id} product={selectedProduct} onOpenMap={() => navigate('map')} />
          )}
          {page === 'explore' && (
            <ExploreHome
              products={exploreProducts}
              onNavigate={(nextPage: ExplorePageId) => navigate(nextPage)}
              onCreateRelease={() => {
                setCreateReleaseRequested(true)
                navigate('releases')
              }}
            />
          )}
          {page === 'releases' && (
            <ReleasesView
              products={exploreProducts}
              onNavigate={(nextPage) => navigate(nextPage)}
              createReleaseRequested={createReleaseRequested}
              onCreateReleaseRequestHandled={acknowledgeReleaseCreationRequest}
            />
          )}
          {page === 'mission-queue' && (
            <MissionQueueView
              products={exploreProducts}
              onOpenSession={(sessionId) => {
                setActiveSessionId(sessionId)
                navigate('sessions')
              }}
            />
          )}
          {page === 'sessions' && (
            <ExplorationSessionsView
              products={exploreProducts}
              activeSessionId={activeSessionId}
              onContinueToDebrief={(sessionId) => {
                setActiveSessionId(sessionId)
                navigate('debriefs')
              }}
              onOpenQueue={() => navigate('mission-queue')}
            />
          )}
          {page === 'debriefs' && (
            <DebriefsView
              products={exploreProducts}
              activeSessionId={activeSessionId}
              onNavigate={(nextPage) => navigate(nextPage)}
            />
          )}
          {page === 'learn' && (
            <FutureEnterpriseView />
          )}
          {(page === 'overview' || page === 'map' || page === 'risk-assessment' || page === 'missions') && !selectedProduct && (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
              <h1 className="text-xl font-bold">Choose a product first</h1>
              <button type="button" onClick={() => navigate('products')} className="mt-4 text-sm font-semibold text-blue-700 hover:text-blue-900">Browse Products</button>
            </div>
          )}
        </main>
        <footer className="mt-auto border-t border-slate-200 bg-white">
          <div className="flex flex-col gap-2 px-5 py-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
            <p><strong className="font-bold text-slate-800">Ashlar</strong> <span className="mx-1">by Qualessa</span></p>
            <p>Plan with purpose. Explore with curiosity.</p>
          </div>
        </footer>
      </div>
      {(showCreateForm || editingProduct) && (
        <ProductFormModal
          key={editingProduct?.id ?? 'new-product'}
          product={editingProduct ?? undefined}
          onClose={() => {
            setShowCreateForm(false)
            setEditingProduct(null)
          }}
          onSubmit={(values) => editingProduct ? updateProduct(editingProduct, values) : createProduct(values)}
        />
      )}
    </div>
  )
}
