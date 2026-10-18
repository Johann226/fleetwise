import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { clsx } from 'clsx'
import { CalendarCheck, CalendarClock, Check, Flag, LogIn, LogOut, MapPin, Plus, Route, X } from 'lucide-react'
import type { Mission, MissionStatus } from '../data/types'
import { DEMO_USER, useStore } from '../store/store'
import { useToast } from '../components/toast'
import { Badge, Button, Card, CardHeader, Field, Input, Kpi, Modal, PageHeader, Select, Tabs } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { AssetLink, ExportButton } from '../components/common'
import { DAY, addDays, fmtDate, num, toInputDate, todayIso } from '../lib/format'
import { assetMap } from '../lib/selectors'
import type { Tone } from '../lib/selectors'

const LABEL: Record<MissionStatus, [string, Tone]> = { demande: ['À valider', 'orange'], approuvee: ['Approuvée', 'green'], refusee: ['Refusée', 'red'], en_cours: ['En cours', 'indigo'], terminee: ['Retour enregistré', 'blue'], cloturee: ['Clôturée', 'gray'] }
type View = 'valider' | 'avenir' | 'en_cours' | 'terminees' | 'refusees'
const VIEW_STATUSES: Record<View, MissionStatus[]> = { valider: ['demande'], avenir: ['approuvee'], en_cours: ['en_cours'], terminees: ['terminee', 'cloturee'], refusees: ['refusee'] }
const endOfDay = (v: string) => new Date(`${v}T18:00:00Z`).toISOString()
const startOfDay = (v: string) => new Date(`${v}T07:00:00Z`).toISOString()

export default function Missions() {
  const { state, missionAction } = useStore()
  const toast = useToast()
  const [view, setView] = useState<View>('valider')
  const [creating, setCreating] = useState(false)
  const [approving, setApproving] = useState<Mission | null>(null)
  const [returning, setReturning] = useState<Mission | null>(null)
  const am = useMemo(() => assetMap(state), [state])
  const driverName = (id?: string) => state.drivers.find((d) => d.id === id)?.name ?? '—'
  const count = (v: View) => state.missions.filter((m) => VIEW_STATUSES[v].includes(m.status)).length
  const rows = state.missions.filter((m) => VIEW_STATUSES[view].includes(m.status))
  const run = (m: Mission, action: Parameters<typeof missionAction>[1], ok: string) => {
    const r = missionAction(m.id, action)
    toast.result(r.ok ? { ok: true, message: ok } : r)
  }

  const actions = (m: Mission) => {
    switch (m.status) {
      case 'demande':
        return (
          <div className="flex justify-end gap-1.5">
            <Button size="sm" variant="danger" icon={X} onClick={() => run(m, { type: 'refuse' }, `Mission ${m.id} refusée`)}>
              Refuser
            </Button>
            <Button size="sm" variant="success" icon={Check} onClick={() => setApproving(m)}>
              Approuver
            </Button>
          </div>
        )
      case 'approuvee':
        return (
          <Button size="sm" icon={LogOut} onClick={() => run(m, { type: 'depart' }, `Départ enregistré — ${m.assetId} en mission`)}>
            Simuler le départ
          </Button>
        )
      case 'en_cours':
        return (
          <Button size="sm" variant="primary" icon={LogIn} onClick={() => setReturning(m)}>
            Enregistrer le retour
          </Button>
        )
      case 'terminee':
        return (
          <Button size="sm" icon={Flag} onClick={() => run(m, { type: 'close' }, `Mission ${m.id} clôturée`)}>
            Clôturer
          </Button>
        )
      default:
        return null
    }
  }

  return (
    <>
      <PageHeader
        title="Réservations et missions"
        description="Demandes de véhicules, validation, départ, retour et clôture — sans double réservation."
        actions={
          <>
            <ExportButton
              filename="missions"
              headers={['ID', 'Demandeur', 'Actif', 'Destination', 'Motif', 'Départ', 'Retour prévu', 'Statut', 'Conducteur', 'Km départ', 'Km retour']}
              rows={() => state.missions.map((m) => [m.id, m.requester, m.assetId ?? '', m.destination, m.reason, fmtDate(m.start), fmtDate(m.end), LABEL[m.status][0], driverName(m.driverId), m.kmStart ?? '', m.kmEnd ?? ''])}
            />
            <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
              Nouvelle réservation
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={CalendarClock} tone="orange" label="Demandes à valider" value={num(count('valider'))} onClick={() => setView('valider')} />
        <Kpi icon={CalendarCheck} tone="green" label="Missions à venir" value={num(count('avenir'))} onClick={() => setView('avenir')} />
        <Kpi icon={Route} tone="indigo" label="Missions en cours" value={num(count('en_cours'))} onClick={() => setView('en_cours')} />
        <Kpi icon={Flag} tone="gray" label="Missions terminées" value={num(count('terminees'))} onClick={() => setView('terminees')} />
      </div>

      <Planning onSelect={(v) => setView(v)} />

      <div className="mt-4">
        <Tabs
          value={view}
          onChange={setView}
          tabs={[
            { id: 'valider', label: 'À valider', count: count('valider') },
            { id: 'avenir', label: 'À venir', count: count('avenir') },
            { id: 'en_cours', label: 'En cours', count: count('en_cours') },
            { id: 'terminees', label: 'Terminées', count: count('terminees') },
            { id: 'refusees', label: 'Refusées', count: count('refusees') },
          ]}
        />
      </div>
      <Card className="mt-4">
        <DataTable
          rows={rows}
          rowKey={(m) => m.id}
          initialSort={{ key: 'start', dir: view === 'terminees' ? 'desc' : 'asc' }}
          emptyText="Aucune mission dans cet état."
          columns={[
            { key: 'id', header: 'ID', sort: (m) => m.id, render: (m) => <span className="font-medium text-slate-900">{m.id}</span> },
            { key: 'asset', header: 'Actif', render: (m) => (m.assetId ? <AssetLink asset={am.get(m.assetId)} id={m.assetId} /> : <span className="text-xs text-amber-600">À affecter</span>) },
            { key: 'dest', header: 'Destination et motif', sort: (m) => m.destination, render: (m) => <span>{m.destination}<span className="block text-xs text-slate-500">{m.reason} · {m.requester}</span></span> },
            { key: 'start', header: 'Départ → retour prévu', sort: (m) => m.start, render: (m) => `${fmtDate(m.start)} → ${fmtDate(m.end)}` },
            ...(view === 'en_cours' || view === 'terminees'
              ? [{ key: 'km', header: 'Km départ → retour', align: 'right' as const, render: (m: Mission) => (m.kmStart !== undefined ? `${num(m.kmStart)} → ${m.kmEnd !== undefined ? num(m.kmEnd) : '…'}` : '—') }]
              : view === 'avenir'
                ? [{ key: 'drv', header: 'Conducteur', hideOnMobile: true, render: (m: Mission) => driverName(m.driverId) }]
                : []),
            { key: 'st', header: 'Statut', render: (m) => <Badge tone={LABEL[m.status][1]}>{LABEL[m.status][0]}</Badge> },
            { key: 'act', header: '', align: 'right', render: actions },
          ]}
          mobileCard={(m) => (
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-900">
                  {m.id} · {m.destination}
                </span>
                <Badge tone={LABEL[m.status][1]}>{LABEL[m.status][0]}</Badge>
              </div>
              <div className="text-xs text-slate-500">
                {fmtDate(m.start)} → {fmtDate(m.end)} · {m.assetId ?? 'actif à affecter'} · {driverName(m.driverId)}
              </div>
              <div className="mt-2">{actions(m)}</div>
            </div>
          )}
        />
      </Card>

      {creating && <MissionForm onClose={() => setCreating(false)} />}
      {approving && <ApproveModal m={approving} onClose={() => setApproving(null)} />}
      {returning && <ReturnModal m={returning} onClose={() => setReturning(null)} />}
    </>
  )
}

// Planning simplifié sur 14 jours : une ligne par actif réservé
function Planning({ onSelect }: { onSelect: (v: View) => void }) {
  const { state } = useStore()
  const from = new Date(new Date().setUTCHours(0, 0, 0, 0) - 2 * DAY).getTime()
  const days = 14
  const to = from + days * DAY
  const items = state.missions.filter((m) => m.assetId && ['approuvee', 'en_cours', 'demande'].includes(m.status) && new Date(m.end).getTime() > from && new Date(m.start).getTime() < to)
  const assets = [...new Set(items.map((m) => m.assetId!))].sort()
  const pos = (iso: string) => Math.min(100, Math.max(0, ((new Date(iso).getTime() - from) / (to - from)) * 100))
  const today = pos(todayIso())
  return (
    <Card className="mt-4">
      <CardHeader title="Planning des réservations" subtitle="14 jours glissants — une ligne par véhicule réservé" />
      <div className="overflow-x-auto p-3">
        <div className="min-w-[720px]">
          <div className="ml-24 grid text-[10.5px] text-slate-500" style={{ gridTemplateColumns: `repeat(${days}, 1fr)` }}>
            {Array.from({ length: days }, (_, i) => (
              <div key={i} className="border-l border-line pl-1">
                {fmtDate(new Date(from + i * DAY).toISOString()).slice(0, 5)}
              </div>
            ))}
          </div>
          {assets.length === 0 && <div className="py-6 text-center text-sm text-slate-500">Aucune réservation sur la période.</div>}
          {assets.map((id) => (
            <div key={id} className="flex items-center border-t border-line/60 py-1">
              <Link to={`/parc/${id}`} className="w-24 shrink-0 text-xs font-medium text-slate-700 hover:underline">
                {id}
              </Link>
              <div className="relative h-6 flex-1">
                <div className="absolute inset-y-0 w-px bg-red-400" style={{ left: `${today}%` }} />
                {items
                  .filter((m) => m.assetId === id)
                  .map((m) => (
                    <button
                      key={m.id}
                      onClick={() => onSelect(m.status === 'en_cours' ? 'en_cours' : m.status === 'demande' ? 'valider' : 'avenir')}
                      title={`${m.id} — ${m.destination} (${fmtDate(m.start)} → ${fmtDate(m.end)})`}
                      className={clsx('absolute inset-y-0.5 truncate rounded px-1.5 text-left text-[10.5px] font-medium text-white', m.status === 'en_cours' ? 'bg-indigo-500' : m.status === 'demande' ? 'bg-amber-500' : 'bg-emerald-600')}
                      style={{ left: `${pos(m.start)}%`, width: `${Math.max(2, pos(m.end) - pos(m.start))}%` }}
                    >
                      {m.destination}
                    </button>
                  ))}
              </div>
            </div>
          ))}
          <div className="mt-2 flex gap-4 text-[11px] text-slate-500">
            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-amber-500" /> À valider</span>
            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-emerald-600" /> Approuvée</span>
            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-indigo-500" /> En cours</span>
            <span className="flex items-center gap-1"><span className="h-2 w-px bg-red-400" /> Aujourd’hui</span>
          </div>
        </div>
      </div>
    </Card>
  )
}

function availableVehicles(state: ReturnType<typeof useStore>['state']) {
  return state.assets.filter((a) => a.kind === 'vehicule' && a.status !== 'maintenance' && a.status !== 'immobilise')
}

function MissionForm({ onClose }: { onClose: () => void }) {
  const { state, createMission } = useStore()
  const toast = useToast()
  const [f, setF] = useState({ requester: DEMO_USER, destination: '', reason: '', start: toInputDate(addDays(todayIso(), 1)), end: toInputDate(addDays(todayIso(), 2)), assetId: '', driverId: '' })
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  const save = () => {
    if (!f.destination.trim() || !f.reason.trim()) return toast.error('La destination et le motif sont obligatoires.')
    const r = createMission({ requester: f.requester, destination: f.destination.trim(), reason: f.reason.trim(), start: startOfDay(f.start), end: endOfDay(f.end), assetId: f.assetId || undefined, driverId: f.driverId || undefined })
    toast.result(r)
    if (r.ok) onClose()
  }
  return (
    <Modal open wide onClose={onClose} title="Nouvelle demande de réservation" subtitle="La demande est soumise à validation. Le contrôle des chevauchements est automatique." footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save}>Envoyer la demande</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Demandeur">
          <Input value={f.requester} onChange={(e) => set('requester', e.target.value)} />
        </Field>
        <Field label="Destination">
          <Input value={f.destination} onChange={(e) => set('destination', e.target.value)} placeholder="Koudougou" />
        </Field>
        <Field label="Motif" className="sm:col-span-2">
          <Input value={f.reason} onChange={(e) => set('reason', e.target.value)} placeholder="Supervision de chantier" />
        </Field>
        <Field label="Départ">
          <Input type="date" value={f.start} onChange={(e) => set('start', e.target.value)} />
        </Field>
        <Field label="Retour prévu">
          <Input type="date" value={f.end} onChange={(e) => set('end', e.target.value)} />
        </Field>
        <Field label="Véhicule souhaité (facultatif)">
          <Select value={f.assetId} onChange={(e) => set('assetId', e.target.value)}>
            <option value="">À affecter lors de la validation</option>
            {availableVehicles(state).map((a) => (
              <option key={a.id} value={a.id}>
                {a.id} — {a.brand} {a.model}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Conducteur (facultatif)">
          <Select value={f.driverId} onChange={(e) => set('driverId', e.target.value)}>
            <option value="">—</option>
            {state.drivers.filter((d) => d.status !== 'conge').map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </Modal>
  )
}

function ApproveModal({ m, onClose }: { m: Mission; onClose: () => void }) {
  const { state, missionAction } = useStore()
  const toast = useToast()
  const [assetId, setAssetId] = useState(m.assetId ?? '')
  const [driverId, setDriverId] = useState(m.driverId ?? '')
  const busy = (id: string) => state.missions.find((x) => x.id !== m.id && x.assetId === id && ['approuvee', 'en_cours'].includes(x.status) && x.start < m.end && m.start < x.end)
  const save = () => {
    if (!assetId) return toast.error('Affectez un véhicule à la mission.')
    const r = missionAction(m.id, { type: 'approve', assetId, driverId: driverId || undefined })
    toast.result(r.ok ? { ok: true, message: `Mission ${m.id} approuvée — ${assetId} réservé` } : r)
    if (r.ok) onClose()
  }
  return (
    <Modal open onClose={onClose} title={`Approuver la mission ${m.id}`} subtitle={`${m.destination} · ${fmtDate(m.start)} → ${fmtDate(m.end)}`} footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="success" icon={Check} onClick={save}>Approuver</Button></>}>
      <div className="space-y-4">
        <Field label="Véhicule affecté" hint="Les véhicules déjà réservés sur la période sont signalés.">
          <Select value={assetId} onChange={(e) => setAssetId(e.target.value)}>
            <option value="">Sélectionner…</option>
            {availableVehicles(state).map((a) => {
              const c = busy(a.id)
              return (
                <option key={a.id} value={a.id}>
                  {a.id} — {a.brand} {a.model} {c ? `(réservé : ${c.id})` : a.status === 'mission' ? '(actuellement en mission)' : ''}
                </option>
              )
            })}
          </Select>
        </Field>
        <Field label="Conducteur">
          <Select value={driverId} onChange={(e) => setDriverId(e.target.value)}>
            <option value="">—</option>
            {state.drivers.filter((d) => d.status !== 'conge').map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} — {d.role}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex items-start gap-2 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <MapPin className="mt-0.5 size-3.5 shrink-0" /> Demandé par {m.requester} — {m.reason}
        </div>
      </div>
    </Modal>
  )
}

function ReturnModal({ m, onClose }: { m: Mission; onClose: () => void }) {
  const { missionAction } = useStore()
  const toast = useToast()
  const [km, setKm] = useState(String((m.kmStart ?? 0) + 250))
  const save = () => {
    const r = missionAction(m.id, { type: 'return', kmEnd: Number(km) })
    toast.result(r.ok ? { ok: true, message: `Retour enregistré — ${m.assetId} de nouveau disponible` } : r)
    if (r.ok) onClose()
  }
  return (
    <Modal open onClose={onClose} title={`Retour de mission ${m.id}`} subtitle={`${m.assetId} — kilométrage au départ : ${num(m.kmStart ?? 0)} km`} footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save}>Enregistrer le retour</Button></>}>
      <Field label="Kilométrage au retour" hint={`Distance parcourue : ${num(Math.max(0, Number(km) - (m.kmStart ?? 0)))} km`}>
        <Input type="number" value={km} onChange={(e) => setKm(e.target.value)} />
      </Field>
    </Modal>
  )
}
