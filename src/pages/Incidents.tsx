import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, CircleDot, Plus, RotateCcw, ShieldAlert, Siren, Wallet, Wrench } from 'lucide-react'
import type { Incident } from '../data/types'
import { DEMO_USER, useStore } from '../store/store'
import { useToast } from '../components/toast'
import { Badge, Button, Card, CardHeader, DL, Drawer, Field, Input, Kpi, Modal, PageHeader, Select, Textarea, Timeline } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import { AssetLink, ExportButton, RepairBadge, SearchInput } from '../components/common'
import { fcfa, fmtDate, fromInputDate, num, toInputDate, todayIso } from '../lib/format'
import { assetMap } from '../lib/selectors'
import type { Tone } from '../lib/selectors'

const TYPES: Incident['type'][] = ['Accident', 'Panne majeure', 'Dommage', 'Crevaison', 'Immobilisation', 'Incident de chantier']
const SEVERITY: Record<Incident['severity'], [string, Tone]> = { mineure: ['Mineure', 'gray'], moderee: ['Modérée', 'orange'], grave: ['Grave', 'red'] }
const STATUS: Record<Incident['status'], [string, Tone]> = { ouvert: ['Ouvert', 'red'], en_traitement: ['En traitement', 'orange'], clos: ['Clos', 'green'] }

export default function Incidents() {
  const { state } = useStore()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')
  const [creating, setCreating] = useState(false)
  const am = useMemo(() => assetMap(state), [state])
  const selected = state.incidents.find((i) => i.id === params.get('id'))

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return state.incidents.filter((i) => (!status || i.status === status) && (!type || i.type === type) && (!t || [i.id, i.assetId, i.place, i.description].some((v) => v.toLowerCase().includes(t))))
  }, [state.incidents, q, status, type])

  const open = state.incidents.filter((i) => i.status !== 'clos')
  const yearStart = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1)).toISOString()

  return (
    <>
      <PageHeader
        title="Incidents et sinistres"
        description="Accidents, pannes majeures, dommages et incidents de chantier — avec lien vers les ordres de réparation."
        actions={
          <>
            <ExportButton
              filename="incidents"
              headers={['Référence', 'Actif', 'Date', 'Lieu', 'Type', 'Description', 'Gravité', 'Statut', 'Coût estimé (FCFA)', 'Ordre lié']}
              rows={() => rows.map((i) => [i.id, i.assetId, fmtDate(i.date), i.place, i.type, i.description, SEVERITY[i.severity][0], STATUS[i.status][0], i.cost, i.repairId ?? ''])}
            />
            <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
              Déclarer un incident
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Siren} tone="red" label="Incidents ouverts" value={num(open.length)} onClick={() => setStatus('ouvert')} />
        <Kpi icon={ShieldAlert} tone="orange" label="Graves (en cours)" value={num(open.filter((i) => i.severity === 'grave').length)} />
        <Kpi icon={Wallet} tone="blue" label="Coût estimé (ouverts)" value={fcfa(open.reduce((t, i) => t + i.cost, 0))} />
        <Kpi icon={CircleDot} tone="gray" label="Déclarés cette année" value={num(state.incidents.filter((i) => i.date >= yearStart).length)} />
      </div>
      <Card className="mt-4">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Référence, actif, lieu…" />
          <Select value={type} onChange={(e) => setType(e.target.value)} className="sm:w-48">
            <option value="">Tous les types</option>
            {TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-40">
            <option value="">Tous les statuts</option>
            {(Object.keys(STATUS) as Incident['status'][]).map((s) => (
              <option key={s} value={s}>
                {STATUS[s][0]}
              </option>
            ))}
          </Select>
        </FilterBar>
        <DataTable
          rows={rows}
          rowKey={(i) => i.id}
          onRowClick={(i) => setParams({ id: i.id })}
          initialSort={{ key: 'date', dir: 'desc' }}
          columns={[
            { key: 'id', header: 'Référence', sort: (i) => i.id, render: (i) => <span className="font-medium text-slate-900">{i.id}</span> },
            { key: 'asset', header: 'Actif', sort: (i) => i.assetId, render: (i) => <AssetLink asset={am.get(i.assetId)} id={i.assetId} /> },
            { key: 'date', header: 'Date', sort: (i) => i.date, render: (i) => fmtDate(i.date) },
            { key: 'type', header: 'Type', sort: (i) => i.type, render: (i) => i.type },
            { key: 'place', header: 'Lieu', hideOnMobile: true, render: (i) => i.place },
            { key: 'desc', header: 'Description', className: 'max-w-64 truncate', hideOnMobile: true, render: (i) => <span title={i.description}>{i.description}</span> },
            { key: 'sev', header: 'Gravité', sort: (i) => ['mineure', 'moderee', 'grave'].indexOf(i.severity), render: (i) => <Badge tone={SEVERITY[i.severity][1]} dot={false}>{SEVERITY[i.severity][0]}</Badge> },
            { key: 'st', header: 'Statut', sort: (i) => i.status, render: (i) => <Badge tone={STATUS[i.status][1]}>{STATUS[i.status][0]}</Badge> },
            { key: 'cost', header: 'Coût estimé', align: 'right', sort: (i) => i.cost, render: (i) => fcfa(i.cost) },
            { key: 'or', header: 'Ordre lié', render: (i) => (i.repairId ? <Link onClick={(e) => e.stopPropagation()} to={`/reparations/${i.repairId}`} className="text-brand-600 hover:underline">{i.repairId}</Link> : '—') },
          ]}
          mobileCard={(i) => (
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-900">
                  {i.id} · {i.type}
                </span>
                <Badge tone={STATUS[i.status][1]}>{STATUS[i.status][0]}</Badge>
              </div>
              <div className="truncate text-xs text-slate-500">
                {fmtDate(i.date)} · {i.assetId} · {i.description}
              </div>
            </div>
          )}
        />
      </Card>

      {selected && <IncidentDrawer i={selected} onClose={() => setParams({}, { replace: true })} />}
      {creating && <IncidentForm onClose={() => setCreating(false)} onCreated={(id) => setParams({ id })} />}
    </>
  )
}

function IncidentDrawer({ i, onClose }: { i: Incident; onClose: () => void }) {
  const { state, setIncidentStatus, createRepair } = useStore()
  const toast = useToast()
  const nav = useNavigate()
  const a = state.assets.find((x) => x.id === i.assetId)
  const repair = state.repairs.find((r) => r.id === i.repairId)
  const change = (s: Incident['status']) => {
    setIncidentStatus(i.id, s)
    toast.success(`Incident ${i.id} : ${STATUS[s][0].toLowerCase()}`)
  }
  const createOrder = () => {
    const id = createRepair({ assetId: i.assetId, description: `${i.type} — ${i.description}`, urgency: i.severity === 'grave' ? 'critique' : i.severity === 'moderee' ? 'haute' : 'normale', declarant: DEMO_USER, estimate: i.cost, submit: true, immobilize: a?.status === 'immobilise' })
    setIncidentStatus(i.id, 'en_traitement', id)
    toast.success(`Ordre ${id} créé et lié à ${i.id}`)
    nav(`/reparations/${id}`)
  }
  return (
    <Drawer
      open
      onClose={onClose}
      title={`Incident ${i.id}`}
      subtitle={`${i.type} · ${fmtDate(i.date)}`}
      actions={
        <>
          {!i.repairId && i.status !== 'clos' && (
            <Button variant="primary" icon={Wrench} onClick={createOrder}>
              Créer l’ordre de réparation
            </Button>
          )}
          {i.status === 'ouvert' && <Button onClick={() => change('en_traitement')}>Prendre en charge</Button>}
          {i.status !== 'clos' ? (
            <Button variant="success" icon={CheckCircle2} onClick={() => change('clos')}>
              Clore l’incident
            </Button>
          ) : (
            <Button icon={RotateCcw} onClick={() => change('ouvert')}>
              Rouvrir
            </Button>
          )}
        </>
      }
    >
      <div className="mb-4 flex flex-wrap gap-2">
        <Badge tone={STATUS[i.status][1]}>{STATUS[i.status][0]}</Badge>
        <Badge tone={SEVERITY[i.severity][1]} dot={false}>
          Gravité {SEVERITY[i.severity][0].toLowerCase()}
        </Badge>
      </div>
      <DL
        items={[
          ['Actif', <AssetLink asset={a} id={i.assetId} />],
          ['Lieu (fictif)', i.place],
          ['Coût estimé', fcfa(i.cost)],
          ['Ordre de réparation', repair ? <Link to={`/reparations/${repair.id}`} className="text-brand-600 hover:underline">{repair.id}</Link> : '—'],
        ]}
      />
      {repair && (
        <div className="mt-3 flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-sm">
          <span>Statut de l’ordre lié</span>
          <RepairBadge status={repair.status} />
        </div>
      )}
      <p className="mt-4 text-sm text-slate-700">{i.description}</p>
      <Card className="mt-5">
        <CardHeader title="Historique" />
        <div className="p-4">
          <Timeline items={[...i.history].reverse().map((h) => ({ date: fmtDate(h.date), label: h.label, by: h.by }))} />
        </div>
      </Card>
    </Drawer>
  )
}

function IncidentForm({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const { state, createIncident } = useStore()
  const toast = useToast()
  const [f, setF] = useState({ assetId: '', date: toInputDate(todayIso()), place: '', type: 'Panne majeure' as Incident['type'], description: '', severity: 'moderee' as Incident['severity'], cost: '' })
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  const save = () => {
    if (!f.assetId || !f.description.trim()) return toast.error('L’actif et la description sont obligatoires.')
    const id = createIncident({ assetId: f.assetId, date: fromInputDate(f.date), place: f.place.trim() || 'Non précisé', type: f.type, description: f.description.trim(), severity: f.severity, cost: Number(f.cost) || 0 })
    toast.success(`Incident ${id} déclaré${f.type === 'Immobilisation' || f.severity === 'grave' ? ` — ${f.assetId} immobilisé` : ''}`)
    onClose()
    onCreated(id)
  }
  return (
    <Modal open wide onClose={onClose} title="Déclarer un incident" subtitle="Un incident grave ou une immobilisation met l’actif au statut « Immobilisé »." footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save}>Déclarer</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Actif" className="sm:col-span-2">
          <Select value={f.assetId} onChange={(e) => set('assetId', e.target.value)}>
            <option value="">Sélectionner un actif…</option>
            {state.assets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.id} — {a.brand} {a.model} {a.plate ? `(${a.plate})` : ''}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Type">
          <Select value={f.type} onChange={(e) => set('type', e.target.value)}>
            {TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </Field>
        <Field label="Gravité">
          <Select value={f.severity} onChange={(e) => set('severity', e.target.value)}>
            <option value="mineure">Mineure</option>
            <option value="moderee">Modérée</option>
            <option value="grave">Grave</option>
          </Select>
        </Field>
        <Field label="Date">
          <Input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} />
        </Field>
        <Field label="Lieu">
          <Input value={f.place} onChange={(e) => set('place', e.target.value)} placeholder="Route nationale 1, PK 25" />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <Textarea value={f.description} onChange={(e) => set('description', e.target.value)} />
        </Field>
        <Field label="Coût estimé (FCFA)">
          <Input type="number" min={0} value={f.cost} onChange={(e) => set('cost', e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
