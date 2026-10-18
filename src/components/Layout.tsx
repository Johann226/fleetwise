import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { clsx } from 'clsx'
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarRange,
  Car,
  ClipboardList,
  Construction,
  FileText,
  Fuel,
  LayoutDashboard,
  Menu,
  Package,
  Search,
  Settings,
  ShieldAlert,
  Users,
  Warehouse,
  Wrench,
  X,
} from 'lucide-react'
import { useStore } from '../store/store'
import { assetLabel, buildAlerts } from '../lib/selectors'
import { toneText } from './ui'
import { Welcome, welcomeSeen } from './Welcome'

const NAV = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { group: 'Actifs' },
  { to: '/parc', label: 'Parc automobile', icon: Car },
  { to: '/equipements', label: 'Équipements', icon: Construction },
  { to: '/conducteurs', label: 'Conducteurs et affectations', icon: Users },
  { to: '/missions', label: 'Réservations et missions', icon: CalendarRange },
  { group: 'Exploitation' },
  { to: '/depenses', label: 'Carburant et dépenses', icon: Fuel },
  { to: '/maintenance', label: 'Maintenance', icon: ClipboardList },
  { to: '/reparations', label: 'Ordres de réparation', icon: Wrench },
  { to: '/garages', label: 'Garages et prestataires', icon: Warehouse },
  { to: '/stocks', label: 'Stocks et pièces', icon: Package },
  { group: 'Contrôle' },
  { to: '/documents', label: 'Documents et échéances', icon: FileText },
  { to: '/incidents', label: 'Incidents et sinistres', icon: ShieldAlert },
  { to: '/rapports', label: 'Rapports et analyses', icon: BarChart3 },
  { to: '/parametres', label: 'Paramètres de démo', icon: Settings },
] as const

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { state } = useStore()
  const pending = state.repairs.filter((r) => r.status === 'validation').length
  return (
    <div className="flex h-full flex-col bg-ink-900 text-slate-300">
      <div className="flex h-14 items-center gap-2.5 border-b border-white/10 px-4">
        <div className="grid size-8 place-items-center rounded-md bg-white/10">
          <svg viewBox="0 0 32 32" className="size-5">
            <path d="M9 23V9h14M9 16h10" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" />
          </svg>
        </div>
        <div>
          <div className="text-sm font-semibold tracking-wide text-white">FLEETWISE</div>
          <div className="text-[10px] tracking-wide text-slate-400 uppercase">Flottes et équipements</div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        {NAV.map((n, i) =>
          'group' in n ? (
            <div key={i} className="px-3 pt-4 pb-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
              {n.group}
            </div>
          ) : (
            <NavLink
              key={n.to}
              to={n.to}
              end={'end' in n}
              onClick={onNavigate}
              className={({ isActive }) => clsx('flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] transition-colors', isActive ? 'bg-white/10 font-medium text-white' : 'hover:bg-white/5 hover:text-white')}
            >
              <n.icon className="size-4 shrink-0 opacity-80" />
              <span className="flex-1 truncate">{n.label}</span>
              {n.to === '/reparations' && pending > 0 && <span className="rounded-full bg-amber-500/90 px-1.5 text-[10px] font-semibold text-ink-950">{pending}</span>}
            </NavLink>
          ),
        )}
      </nav>
      <div className="border-t border-white/10 px-4 py-3 text-[11px] leading-relaxed text-slate-400">
        <div className="flex items-center gap-1.5 text-amber-300/90">
          <AlertTriangle className="size-3" /> Démonstration — données fictives
        </div>
        <div>Aucune donnée réelle n’est utilisée ni transmise.</div>
      </div>
    </div>
  )
}

function GlobalSearch() {
  const { state } = useStore()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const results = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (t.length < 2) return []
    const assets = state.assets
      .filter((a) => [a.id, a.plate, a.brand, a.model, a.category, a.site].some((v) => v?.toLowerCase().includes(t)))
      .slice(0, 6)
      .map((a) => ({ id: a.id, label: `${a.id} · ${assetLabel(a)}`, sub: a.plate ?? a.category, to: `/${a.kind === 'vehicule' ? 'parc' : 'equipements'}/${a.id}` }))
    const repairs = state.repairs
      .filter((r) => r.id.toLowerCase().includes(t) || r.description.toLowerCase().includes(t))
      .slice(0, 3)
      .map((r) => ({ id: r.id, label: r.id, sub: r.description, to: `/reparations/${r.id}` }))
    const drivers = state.drivers
      .filter((d) => d.name.toLowerCase().includes(t))
      .slice(0, 3)
      .map((d) => ({ id: d.id, label: d.name, sub: d.role, to: `/conducteurs?id=${d.id}` }))
    return [...assets, ...repairs, ...drivers]
  }, [q, state])
  return (
    <div className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Rechercher un véhicule, une immatriculation, un ordre…"
        className="h-9 w-full rounded-md border border-line bg-slate-50 pr-3 pl-9 text-sm placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none"
      />
      {open && q.trim().length >= 2 && (
        <div className="absolute top-11 right-0 left-0 z-30 overflow-hidden rounded-lg border border-line bg-white shadow-lg">
          {results.length ? (
            results.map((r) => (
              <button
                key={r.id}
                onMouseDown={() => {
                  nav(r.to)
                  setQ('')
                }}
                className="block w-full px-3 py-2 text-left hover:bg-slate-50"
              >
                <div className="text-sm font-medium text-slate-800">{r.label}</div>
                <div className="truncate text-xs text-slate-500">{r.sub}</div>
              </button>
            ))
          ) : (
            <div className="px-3 py-3 text-sm text-slate-500">Aucun résultat pour « {q} »</div>
          )}
        </div>
      )}
    </div>
  )
}

function Notifications() {
  const { state } = useStore()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const alerts = useMemo(() => buildAlerts(state), [state])
  useEffect(() => {
    const h = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])
  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen(!open)} className="relative grid size-9 place-items-center rounded-md text-slate-500 hover:bg-slate-100" aria-label="Notifications">
        <Bell className="size-4.5" />
        {alerts.length > 0 && <span className="absolute top-1 right-1 grid size-4 place-items-center rounded-full bg-red-500 text-[9px] font-semibold text-white">{alerts.length}</span>}
      </button>
      {open && (
        <div className="absolute top-11 right-0 z-30 w-80 overflow-hidden rounded-lg border border-line bg-white shadow-lg">
          <div className="border-b border-line px-3 py-2 text-xs font-semibold text-slate-600">Alertes à traiter</div>
          {alerts.map((a) => (
            <button
              key={a.id}
              onClick={() => {
                nav(a.to)
                setOpen(false)
              }}
              className="flex w-full gap-2.5 px-3 py-2.5 text-left hover:bg-slate-50"
            >
              <AlertTriangle className={clsx('mt-0.5 size-4 shrink-0', toneText[a.tone])} />
              <span>
                <span className="block text-sm text-slate-800">{a.label}</span>
                <span className="block text-xs text-slate-500">{a.detail}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Layout() {
  const { state } = useStore()
  const [mobile, setMobile] = useState(false)
  const [welcome, setWelcome] = useState(() => !welcomeSeen())
  const loc = useLocation()
  useEffect(() => window.scrollTo(0, 0), [loc.pathname])
  const initials = state.settings.orgName.split(/\s+/).filter((w) => /^[A-ZÀ-Ý]/.test(w)).map((w) => w[0]).join('').slice(0, 2)
  return (
    <div className="min-h-full lg:pl-64 print:pl-0">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block print:hidden">
        <Sidebar />
      </aside>
      {mobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 max-w-[85vw]">
            <Sidebar onNavigate={() => setMobile(false)} />
          </div>
          <button className="flex-1 bg-ink-950/50" onClick={() => setMobile(false)} aria-label="Fermer le menu">
            <X className="ml-3 size-5 text-white" />
          </button>
        </div>
      )}
      <header className="sticky top-0 z-20 flex h-14 print:hidden items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur lg:px-6">
        <button className="grid size-9 place-items-center rounded-md text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMobile(true)} aria-label="Ouvrir le menu">
          <Menu className="size-5" />
        </button>
        <div className="hidden flex-1 sm:block">
          <GlobalSearch />
        </div>
        <div className="flex-1 sm:hidden" />
        <span className="hidden rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700 ring-1 ring-amber-600/20 ring-inset xl:inline">Démonstration — données fictives</span>
        <Notifications />
        <div className="flex items-center gap-2.5 border-l border-line pl-3">
          {state.settings.logo ? <img src={state.settings.logo} alt="" className="size-8 rounded-md object-cover" /> : <div className="grid size-8 place-items-center rounded-md bg-brand-100 text-xs font-semibold text-brand-600">{initials || 'FW'}</div>}
          <div className="hidden min-w-0 md:block">
            <div className="max-w-52 truncate text-[13px] font-medium text-slate-800">{state.settings.orgName}</div>
            <div className="text-[11px] text-slate-500">Aminata K. · Responsable du parc</div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 py-5 lg:px-6 lg:py-6">
        <div className="mb-4 sm:hidden print:hidden">
          <GlobalSearch />
        </div>
        <div className="mb-3 rounded-md bg-amber-50 px-3 py-1.5 text-center text-[11px] font-medium text-amber-700 ring-1 ring-amber-600/20 ring-inset lg:hidden print:block">Démonstration — données fictives</div>
        {welcome && <Welcome onClose={() => setWelcome(false)} />}
        <Suspense fallback={<div className="py-16 text-center text-sm text-slate-400">Chargement…</div>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}
