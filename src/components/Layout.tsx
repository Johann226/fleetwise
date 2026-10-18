import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { clsx } from 'clsx'
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Bell,
  Building2,
  Car,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  FileText,
  History,
  Home,
  Inbox,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Receipt,
  Route as RouteIcon,
  Search,
  Settings,
  ShieldAlert,
  Upload,
  Users,
  Warehouse,
  Wrench,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { NavKey } from '../lib/access'
import type { RoleGrant } from '../data/types'
import { NAV, ROLE_META, canOpenPath, visibleAffectations, visibleIncidents, visibleRepairs, visibleVehicles } from '../lib/access'
import { AFF_LABEL, REPAIR_LABEL, assetLabel, buildAlerts, garageName, orgName } from '../lib/selectors'
import { buildTasks } from '../lib/workflow'
import { ScenarioBar } from './ScenarioBar'
import { useStore } from '../store/store'
import { Denied } from './common'
import { toneText } from './ui'

const ICONS: Record<NavKey, LucideIcon> = {
  tasks: Inbox,
  dashboard: LayoutDashboard,
  fleet: Car,
  affectations: ArrowLeftRight,
  people: Users,
  trips: RouteIcon,
  maintenance: ClipboardList,
  repairs: Wrench,
  garages: Warehouse,
  documents: FileText,
  incidents: ShieldAlert,
  expenses: Receipt,
  reports: BarChart3,
  journal: History,
  import: Upload,
  driver: Home,
  driverTrips: RouteIcon,
  garageHome: LayoutDashboard,
  garageLookup: QrCode,
  garageRepairs: Wrench,
  adminHome: LayoutDashboard,
  adminOrgs: Building2,
  adminUsers: Users,
  adminGarages: Warehouse,
  adminAccess: KeyRound,
  adminDemo: Settings,
}

const Logo = () => (
  <div className="grid size-8 place-items-center rounded-md bg-white/10">
    <svg viewBox="0 0 32 32" className="size-5">
      <path d="M9 23V9h14M9 16h10" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  </div>
)

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { state } = useStore()
  const sess = state.session!
  const repairs = visibleRepairs(state, sess)
  const badge: Partial<Record<string, number>> = {
    '/a-traiter': buildTasks(state, sess).length,
    '/reparations': sess.role === 'garage' ? repairs.filter((r) => ['confie', 'diagnostic', 'devis_recu', 'approuve'].includes(r.status)).length : repairs.filter((r) => r.status === 'validation' || r.status === 'soumis' || r.status === 'reception').length,
    '/affectations': state.affectations.filter((a) => (sess.role === 'beneficiaire' ? a.beneficiaryOrgId === sess.orgId && (a.status === 'proposee' || a.status === 'acceptee') : false)).length,
  }
  return (
    <div className="flex h-full flex-col bg-ink-900 text-slate-300">
      <div className="flex h-14 items-center gap-2.5 border-b border-white/10 px-4">
        <Logo />
        <div>
          <div className="text-sm font-semibold tracking-wide text-white">FLEETWISE</div>
          <div className="text-[10px] tracking-wide text-slate-400 uppercase">Gestion du parc automobile</div>
        </div>
      </div>
      <div className="mx-3 mt-3 rounded-md bg-white/5 px-3 py-2 text-[11px] leading-snug">
        <div className="font-semibold text-white">
          Profil {ROLE_META[sess.role].letter} · {ROLE_META[sess.role].short}
        </div>
        <div className="truncate text-slate-400">{sess.garageId ? garageName(state, sess.garageId) : sess.orgId ? orgName(state, sess.orgId) : 'Plateforme'}</div>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-2">
        {NAV[sess.role].map((g, i) => (
          <div key={i}>
            {g.group && <div className="px-3 pt-4 pb-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">{g.group}</div>}
            {g.items.map((n) => {
              const Icon = ICONS[n.key]
              const count = badge[n.to] ?? 0
              return (
                <NavLink key={n.key} to={n.to} end={n.to === '/' || n.to === '/admin' || n.to === '/garage' || n.to === '/chauffeur'} onClick={onNavigate} className={({ isActive }) => clsx('flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] transition-colors', isActive ? 'bg-white/10 font-medium text-white' : 'hover:bg-white/5 hover:text-white')}>
                  <Icon className="size-4 shrink-0 opacity-80" />
                  <span className="flex-1 truncate">{n.label}</span>
                  {count > 0 && <span className="rounded-full bg-amber-500/90 px-1.5 text-[10px] font-semibold text-ink-950">{count}</span>}
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 px-4 py-3 text-[11px] leading-relaxed text-slate-400">
        <div className="flex items-center gap-1.5 text-amber-300/90">
          <AlertTriangle className="size-3" /> Démonstration — données fictives
        </div>
        <div>Profils simulés, sans authentification réelle.</div>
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
    // Tolère espaces, tirets et casse : « dm 1234 bf » retrouve DM-1234-BF. Seul le périmètre du profil est cherché.
    const norm = (x?: string) => (x ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
    const t = norm(q)
    if (t.length < 2) return []
    const hit = (...xs: (string | undefined)[]) => xs.some((x) => norm(x).includes(t))
    const sess = state.session
    const assets = visibleVehicles(state, sess)
      .filter((a) => hit(a.id, a.plate, a.inventoryCode, a.vin, a.brand, a.model, a.category))
      .slice(0, 5)
      .map((a) => ({ id: a.id, type: 'Véhicule', label: `${a.id} · ${assetLabel(a)}`, sub: `${a.plate} · ${a.inventoryCode} · ${orgName(state, a.ownerOrgId)}${a.holderOrgId ? ` → ${orgName(state, a.holderOrgId)}` : ''}`, to: `/parc/${a.id}` }))
    const repairs = visibleRepairs(state, sess)
      .filter((r) => hit(r.id, r.description, r.assetId))
      .slice(0, 3)
      .map((r) => ({ id: r.id, type: 'Réparation', label: `${r.id} · ${REPAIR_LABEL[r.status]}`, sub: `${r.assetId} — ${r.description}`, to: `/reparations/${r.id}` }))
    const affs = visibleAffectations(state, sess)
      .filter((a) => hit(a.id, a.vehicleId))
      .slice(0, 3)
      .map((a) => ({ id: a.id, type: 'Affectation', label: `${a.id} · ${AFF_LABEL[a.status]}`, sub: `${a.vehicleId} — ${orgName(state, a.ownerOrgId)} → ${orgName(state, a.beneficiaryOrgId)}`, to: `/parc/${a.vehicleId}?onglet=affectations` }))
    const incs = visibleIncidents(state, sess)
      .filter((i) => hit(i.id, i.description, i.assetId))
      .slice(0, 3)
      .map((i) => ({ id: i.id, type: 'Incident', label: `${i.id} · ${i.type}`, sub: `${i.assetId} — ${i.description}`, to: `/incidents` }))
    return [...assets, ...repairs, ...affs, ...incs]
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
        aria-label="Rechercher dans votre périmètre"
        placeholder="Immatriculation, code d’inventaire, n° de dossier, d’affectation ou d’incident…"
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
                <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
                  <span className="rounded bg-slate-100 px-1.5 text-[10px] font-semibold tracking-wide text-slate-500 uppercase">{r.type}</span>
                  {r.label}
                </div>
                <div className="truncate text-xs text-slate-500">{r.sub}</div>
              </button>
            ))
          ) : (
            <div className="px-3 py-3 text-sm text-slate-500">Aucun résultat dans votre périmètre pour « {q} »</div>
          )}
        </div>
      )}
    </div>
  )
}

function useOutside(open: boolean, close: () => void) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && close()
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open, close])
  return box
}

function Notifications() {
  const { state } = useStore()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const box = useOutside(open, () => setOpen(false))
  const alerts = useMemo(() => buildAlerts(state, state.session), [state])
  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen(!open)} className="relative grid size-9 place-items-center rounded-md text-slate-500 hover:bg-slate-100" aria-label="Notifications">
        <Bell className="size-4.5" />
        {alerts.length > 0 && <span className="absolute top-1 right-1 grid size-4 place-items-center rounded-full bg-red-500 text-[9px] font-semibold text-white">{alerts.length}</span>}
      </button>
      {open && (
        <div className="absolute top-11 right-0 z-30 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-line bg-white shadow-lg">
          <div className="border-b border-line px-3 py-2 text-xs font-semibold text-slate-600">Notifications de votre périmètre</div>
          {alerts.length ? (
            alerts.map((a) => (
              <button
                key={a.id}
                onClick={() => {
                  nav(a.to)
                  setOpen(false)
                }}
                className="flex w-full gap-2.5 px-3 py-2.5 text-left hover:bg-slate-50"
              >
                <AlertTriangle className={clsx('mt-0.5 size-4 shrink-0', toneText[a.tone])} />
                <span className="min-w-0">
                  <span className="block text-sm text-slate-800">{a.label}</span>
                  <span className="block truncate text-xs text-slate-500">{a.detail}</span>
                </span>
              </button>
            ))
          ) : (
            <div className="px-3 py-4 text-sm text-slate-500">Rien à traiter pour le moment.</div>
          )}
        </div>
      )}
    </div>
  )
}

export const grantLabel = (s: ReturnType<typeof useStore>['state'], g: RoleGrant) => `${ROLE_META[g.role].short}${g.garageId ? ` — ${garageName(s, g.garageId)}` : g.orgId ? ` — ${orgName(s, g.orgId)}` : ''}`

/** Sélecteur de contexte : un compte multi-rôles change de rôle sans cumuler les privilèges. */
function ProfileMenu({ compact }: { compact?: boolean }) {
  const { state, me, login, logout } = useStore()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const box = useOutside(open, () => setOpen(false))
  const sess = state.session!
  const others = (me?.roles ?? []).filter((g) => !(g.role === sess.role && g.orgId === sess.orgId && g.garageId === sess.garageId))
  const initials = (me?.name ?? '?').split(' ').map((w) => w[0]).join('').slice(0, 2)
  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-md py-1 pr-1.5 pl-1 hover:bg-slate-100" aria-label="Profil et rôle actif">
        <div className="grid size-8 place-items-center rounded-md bg-brand-100 text-xs font-semibold text-brand-600">{initials}</div>
        {!compact && (
          <div className="hidden min-w-0 text-left md:block">
            <div className="max-w-48 truncate text-[13px] font-medium text-slate-800">{me?.name}</div>
            <div className="max-w-48 truncate text-[11px] text-slate-500">{grantLabel(state, sess)}</div>
          </div>
        )}
        <ChevronDown className="size-3.5 text-slate-400" />
      </button>
      {open && (
        <div className="absolute top-11 right-0 z-30 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-line bg-white shadow-lg">
          <div className="border-b border-line px-3 py-2.5">
            <div className="text-sm font-medium text-slate-800">{me?.name}</div>
            <div className="text-xs text-slate-500">{me?.title}</div>
            <div className="mt-1.5 inline-flex rounded-full bg-ink-900 px-2 py-0.5 text-[11px] font-medium text-white">Rôle actif : {grantLabel(state, sess)}</div>
          </div>
          {others.length > 0 && (
            <div className="border-b border-line py-1">
              <div className="px-3 pt-1.5 pb-1 text-[11px] font-semibold text-slate-500">Changer de contexte (même compte)</div>
              {others.map((g) => (
                <button
                  key={`${g.role}-${g.orgId}-${g.garageId}`}
                  onClick={() => {
                    login({ userId: me!.id, role: g.role, orgId: g.orgId, garageId: g.garageId })
                    setOpen(false)
                    nav(ROLE_META[g.role].home)
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"
                >
                  <ArrowLeftRight className="size-3.5 text-slate-400" /> {grantLabel(state, g)}
                </button>
              ))}
              <p className="px-3 pb-2 text-[11px] text-slate-400">Les droits ne se cumulent pas : seul le rôle actif s’applique.</p>
            </div>
          )}
          <button
            onClick={() => {
              setOpen(false)
              nav('/profils')
            }}
            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-slate-50"
          >
            <Users className="size-3.5 text-slate-400" /> Choisir un autre profil de démonstration
          </button>
          <button
            onClick={() => {
              logout()
              nav('/profils')
            }}
            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-slate-600 hover:bg-slate-50"
          >
            <LogOut className="size-3.5 text-slate-400" /> Quitter le profil
          </button>
        </div>
      )}
    </div>
  )
}

const Fallback = () => <div className="py-16 text-center text-sm text-slate-400">Chargement…</div>

/** Interface mobile simplifiée du chauffeur. */
function DriverShell() {
  const loc = useLocation()
  return (
    <div className="min-h-full bg-canvas">
      <header className="sticky top-0 z-20 bg-ink-900 text-white">
        <div className="mx-auto flex h-14 max-w-md items-center gap-2.5 px-4">
          <Logo />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">FLEETWISE</div>
            <div className="text-[10px] text-slate-300">Espace chauffeur · démonstration</div>
          </div>
          <div className="[&_button]:hover:bg-white/10 [&_svg]:text-slate-300">
            <ProfileMenu compact />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-md px-4 pt-4 pb-24">
        <div className="mb-3 rounded-md bg-amber-50 px-3 py-1.5 text-center text-[11px] font-medium text-amber-700 ring-1 ring-amber-600/20 ring-inset">Démonstration — données fictives</div>
        <ScenarioBar />
        <Suspense fallback={<Fallback />}>
          <Outlet />
        </Suspense>
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white">
        <div className="mx-auto grid max-w-md grid-cols-2">
          {[
            { to: '/chauffeur', label: 'Mon véhicule', icon: Car },
            { to: '/chauffeur/deplacements', label: 'Mes déplacements', icon: ClipboardCheck },
          ].map((n) => (
            <Link key={n.to} to={n.to} className={clsx('flex flex-col items-center gap-0.5 py-2.5 text-[11px]', loc.pathname === n.to ? 'font-semibold text-ink-900' : 'text-slate-500')}>
              <n.icon className="size-5" />
              {n.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  )
}

export function Layout() {
  const { state } = useStore()
  const [mobile, setMobile] = useState(false)
  const loc = useLocation()
  useEffect(() => window.scrollTo(0, 0), [loc.pathname])
  const sess = state.session
  if (!sess) return <Navigate to="/profils" replace />
  const allowed = canOpenPath(sess.role, loc.pathname)
  if (sess.role === 'chauffeur')
    return allowed ? <DriverShell /> : <Navigate to="/chauffeur" replace />
  if (loc.pathname === '/' && ROLE_META[sess.role].home !== '/') return <Navigate to={ROLE_META[sess.role].home} replace />
  const searchable = sess.role === 'centrale' || sess.role === 'proprietaire' || sess.role === 'beneficiaire' || sess.role === 'garage'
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
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur lg:px-6 print:hidden">
        <button className="grid size-9 place-items-center rounded-md text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMobile(true)} aria-label="Ouvrir le menu">
          <Menu className="size-5" />
        </button>
        <div className="hidden flex-1 sm:block">{searchable && <GlobalSearch />}</div>
        <div className="flex-1 sm:hidden" />
        <span className="hidden rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700 ring-1 ring-amber-600/20 ring-inset xl:inline">Démonstration — données fictives</span>
        <Notifications />
        <div className="border-l border-line pl-2">
          <ProfileMenu />
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 py-5 lg:px-6 lg:py-6">
        {searchable && (
          <div className="mb-4 sm:hidden print:hidden">
            <GlobalSearch />
          </div>
        )}
        <div className="mb-3 rounded-md bg-amber-50 px-3 py-1.5 text-center text-[11px] font-medium text-amber-700 ring-1 ring-amber-600/20 ring-inset lg:hidden print:block">Démonstration — données fictives · {ROLE_META[sess.role].short}</div>
        <ScenarioBar />
        <Suspense fallback={<Fallback />}>{allowed ? <Outlet /> : <Denied text={`Le profil « ${ROLE_META[sess.role].label} » n’a pas accès à cette page.`} />}</Suspense>
      </main>
    </div>
  )
}
