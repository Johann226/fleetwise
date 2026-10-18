import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, Ban, CalendarClock, CheckCircle2, ClipboardList, Hammer, Plus, Settings2, Wallet } from 'lucide-react'
import type { MaintenanceTask, MaintenanceTrigger } from '../data/types'
import { useStore } from '../store/store'
import { useToast } from '../components/toast'
import { Badge, Button, Card, CardHeader, Field, Input, Kpi, Modal, PageHeader, Select, Tabs } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import { AssetLink, ExportButton, SearchInput } from '../components/common'
import { C, ChartBox, FcfaTooltip, axisFcfa } from '../components/charts'
import { DAY, MONTHS, addDays, fcfa, fmtDate, fromInputDate, num, toInputDate, todayIso } from '../lib/format'
import { assetMap, isMaintenanceCat, meterOf, meterUnit, monthStart, monthlySeries, sum, taskOverdue } from '../lib/selectors'

type View = 'echeances' | 'retard' | 'en_cours' | 'realise' | 'regles'
const TRIGGER_LABEL: Record<MaintenanceTrigger, string> = { date: 'Date', km: 'Kilométrage', heures: 'Heures moteur' }

export default function Maintenance() {
  const { state } = useStore()
  const [params, setParams] = useSearchParams()
  const view = (params.get('vue') as View) || 'echeances'
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [done, setDone] = useState<MaintenanceTask | null>(null)
  const [planning, setPlanning] = useState(false)
  const am = useMemo(() => assetMap(state), [state])
  const setView = (v: View) => setParams(v === 'echeances' ? {} : { vue: v }, { replace: true })

  const groups = useMemo(() => {
    const open = state.maintenance.filter((t) => t.status !== 'realise')
    const overdue = open.filter((t) => taskOverdue(t, am.get(t.assetId)))
    const upcoming = open.filter((t) => t.status === 'planifie' && !overdue.includes(t))
    const soon = upcoming.filter((t) => new Date(t.dueDate).getTime() < Date.now() + 30 * DAY)
    return {
      overdue,
      upcoming,
      soon,
      inProgress: open.filter((t) => t.status === 'en_cours'),
      doneYtd: state.maintenance.filter((t) => t.status === 'realise' && (t.doneDate ?? '') >= new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1)).toISOString()),
    }
  }, [state.maintenance, am])

  const monthCost = sum(state.expenses.filter((e) => e.date >= monthStart() && e.status !== 'rejete' && isMaintenanceCat(e.category)))
  const immobilized = state.assets.filter((a) => a.status === 'immobilise')
  const series = monthlySeries(state).map((r) => ({ mois: MONTHS[r.m], maintenance: r.maintenance }))

  // Calendrier des échéances : 8 semaines glissantes
  const weeks = useMemo(() => {
    const now = Date.now()
    return Array.from({ length: 8 }, (_, w) => {
      const from = now + w * 7 * DAY
      const to = from + 7 * DAY
      const items = state.maintenance.filter((t) => t.status === 'planifie' && new Date(t.dueDate).getTime() >= from && new Date(t.dueDate).getTime() < to)
      return { label: `Sem. du ${fmtDate(new Date(from).toISOString()).slice(0, 5)}`, items }
    })
  }, [state.maintenance])

  const list = view === 'retard' ? groups.overdue : view === 'en_cours' ? groups.inProgress : view === 'realise' ? state.maintenance.filter((t) => t.status === 'realise') : groups.upcoming
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return list.filter((m) => (!kind || am.get(m.assetId)?.kind === kind) && (!t || [m.assetId, m.type, m.responsible, am.get(m.assetId)?.model].some((v) => v?.toLowerCase().includes(t))))
  }, [list, q, kind, am])

  return (
    <>
      <PageHeader
        title="Maintenance"
        description="Plan d’entretien préventif par date, kilométrage ou heures moteur, et suivi des interventions."
        actions={
          <>
            <ExportButton
              filename="plan-de-maintenance"
              headers={['Opération', 'Actif', 'Type d’échéance', 'Date prévue', 'Échéance compteur', 'Responsable', 'Statut', 'Coût (FCFA)']}
              rows={() => rows.map((m) => [m.id, m.assetId, TRIGGER_LABEL[m.trigger], fmtDate(m.dueDate), m.dueMeter ?? '', m.responsible, m.status === 'realise' ? 'Réalisé' : m.status === 'en_cours' ? 'En cours' : 'Planifié', m.cost])}
            />
            <Button variant="primary" icon={Plus} onClick={() => setPlanning(true)}>
              Planifier un entretien
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi icon={CalendarClock} label="À venir (30 jours)" value={num(groups.soon.length)} hint={`${groups.upcoming.length} planifiés au total`} onClick={() => setView('echeances')} />
        <Kpi icon={AlertTriangle} tone="red" label="En retard" value={num(groups.overdue.length)} onClick={() => setView('retard')} />
        <Kpi icon={Hammer} tone="indigo" label="En cours" value={num(groups.inProgress.length)} onClick={() => setView('en_cours')} />
        <Kpi icon={CheckCircle2} tone="green" label="Réalisés (année)" value={num(groups.doneYtd.length)} onClick={() => setView('realise')} />
        <Kpi icon={Ban} tone="red" label="Actifs immobilisés" value={num(immobilized.length)} hint={immobilized.map((a) => a.id).slice(0, 3).join(', ')} />
        <Kpi icon={Wallet} tone="blue" label="Coût du mois" value={fcfa(monthCost)} hint="Réparations, entretien, pneus…" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Calendrier des échéances" subtitle="Entretiens planifiés sur les 8 prochaines semaines" />
          <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4">
            {weeks.map((w) => (
              <div key={w.label} className="rounded-md border border-line p-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">{w.label}</span>
                  <span className="tnum rounded-full bg-slate-100 px-1.5 font-semibold text-slate-700">{w.items.length}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {w.items.slice(0, 6).map((t) => {
                    const a = am.get(t.assetId)
                    return (
                      <Link key={t.id} to={a ? `/${a.kind === 'vehicule' ? 'parc' : 'equipements'}/${a.id}` : '#'} title={`${t.type} — ${fmtDate(t.dueDate)}`} className="rounded bg-brand-50 px-1.5 py-0.5 text-[10.5px] font-medium text-brand-600 hover:bg-brand-100">
                        {t.assetId}
                      </Link>
                    )
                  })}
                  {w.items.length > 6 && <span className="text-[10.5px] text-slate-400">+{w.items.length - 6}</span>}
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Coût mensuel de maintenance" subtitle="Année en cours" />
          <div className="p-3">
            <ChartBox height={200}>
              <BarChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#eef2f6" vertical={false} />
                <XAxis dataKey="mois" tickLine={false} axisLine={false} />
                <YAxis tickFormatter={axisFcfa} tickLine={false} axisLine={false} width={44} />
                <Tooltip content={<FcfaTooltip />} cursor={{ fill: '#f1f5f9' }} />
                <Bar dataKey="maintenance" name="Maintenance" fill={C.maint} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ChartBox>
          </div>
        </Card>
      </div>

      <div className="mt-4">
        <Tabs
          value={view}
          onChange={setView}
          tabs={[
            { id: 'echeances', label: 'Entretiens à venir', count: groups.upcoming.length },
            { id: 'retard', label: 'En retard', count: groups.overdue.length },
            { id: 'en_cours', label: 'En cours', count: groups.inProgress.length },
            { id: 'realise', label: 'Réalisés', count: state.maintenance.filter((t) => t.status === 'realise').length },
            { id: 'regles', label: 'Règles de déclenchement' },
          ]}
        />
      </div>

      {view === 'regles' ? (
        <Rules />
      ) : (
        <Card className="mt-4">
          <FilterBar>
            <SearchInput value={q} onChange={setQ} placeholder="Actif, opération, responsable…" />
            <Select value={kind} onChange={(e) => setKind(e.target.value)} className="sm:w-48">
              <option value="">Véhicules et équipements</option>
              <option value="vehicule">Véhicules</option>
              <option value="equipement">Équipements</option>
            </Select>
            <span className="tnum text-xs text-slate-500 sm:ml-auto">{rows.length} opération(s)</span>
          </FilterBar>
          <DataTable
            rows={rows}
            rowKey={(m) => m.id}
            initialSort={{ key: 'due', dir: view === 'realise' ? 'desc' : 'asc' }}
            emptyText={view === 'retard' ? 'Aucun entretien en retard : le plan est à jour.' : undefined}
            columns={[
              { key: 'asset', header: 'Actif', sort: (m) => m.assetId, render: (m) => <AssetLink asset={am.get(m.assetId)} id={m.assetId} /> },
              { key: 'type', header: 'Opération', sort: (m) => m.type, render: (m) => m.type },
              { key: 'trig', header: 'Déclencheur', hideOnMobile: true, render: (m) => TRIGGER_LABEL[m.trigger] },
              { key: 'due', header: view === 'realise' ? 'Réalisé le' : 'Date prévue', sort: (m) => (view === 'realise' ? (m.doneDate ?? '') : m.dueDate), render: (m) => <span className={taskOverdue(m, am.get(m.assetId)) ? 'font-medium text-red-600' : ''}>{fmtDate(view === 'realise' ? m.doneDate : m.dueDate)}</span> },
              {
                key: 'meter',
                header: 'Échéance compteur',
                align: 'right',
                render: (m) => {
                  const a = am.get(m.assetId)
                  if (!m.dueMeter || !a) return '—'
                  const left = m.dueMeter - meterOf(a)
                  return (
                    <span>
                      {num(m.dueMeter)} {meterUnit(a)}
                      {m.status !== 'realise' && <span className={`block text-xs ${left <= 0 ? 'text-red-600' : 'text-slate-500'}`}>{left <= 0 ? `dépassée de ${num(-left)}` : `reste ${num(left)}`}</span>}
                    </span>
                  )
                },
              },
              { key: 'resp', header: 'Responsable', hideOnMobile: true, render: (m) => m.responsible },
              { key: 'st', header: 'Statut', render: (m) => (taskOverdue(m, am.get(m.assetId)) ? <Badge tone="red">En retard</Badge> : <Badge tone={m.status === 'realise' ? 'green' : m.status === 'en_cours' ? 'indigo' : 'blue'}>{m.status === 'realise' ? 'Réalisé' : m.status === 'en_cours' ? 'En cours' : 'Planifié'}</Badge>) },
              { key: 'cost', header: view === 'realise' ? 'Coût' : 'Coût estimé', align: 'right', sort: (m) => m.cost, render: (m) => fcfa(m.cost) },
              {
                key: 'act',
                header: '',
                align: 'right',
                render: (m) =>
                  m.status !== 'realise' ? (
                    <Button size="sm" icon={CheckCircle2} onClick={() => setDone(m)}>
                      Marquer réalisé
                    </Button>
                  ) : null,
              },
            ]}
          />
        </Card>
      )}

      {done && <DoneModal task={done} onClose={() => setDone(null)} />}
      {planning && <PlanModal onClose={() => setPlanning(false)} />}
    </>
  )
}

function DoneModal({ task, onClose }: { task: MaintenanceTask; onClose: () => void }) {
  const { state, completeMaintenance } = useStore()
  const toast = useToast()
  const a = state.assets.find((x) => x.id === task.assetId)
  const [cost, setCost] = useState(String(task.cost))
  const [meter, setMeter] = useState(String(a ? meterOf(a) : ''))
  const unit = meterUnit(a)
  const rule = state.rules.find((r) => r.appliesTo === a?.kind && r.trigger !== 'date')
  const save = () => {
    const c = Number(cost)
    const m = Number(meter)
    if (!(c >= 0)) return toast.error('Coût invalide.')
    if (a && m < meterOf(a)) return toast.error(`Le relevé ne peut pas être inférieur à la valeur actuelle (${num(meterOf(a))} ${unit}).`)
    completeMaintenance(task.id, c, m || undefined)
    toast.success(`${task.type} réalisé sur ${task.assetId} — prochaine échéance planifiée`)
    onClose()
  }
  return (
    <Modal open onClose={onClose} title="Marquer l’opération comme réalisée" subtitle={`${task.type} — ${task.assetId}`} footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save}>Valider</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Coût réel (FCFA)">
          <Input type="number" min={0} value={cost} onChange={(e) => setCost(e.target.value)} />
        </Field>
        <Field label={`Relevé du compteur (${unit})`}>
          <Input type="number" min={0} value={meter} onChange={(e) => setMeter(e.target.value)} />
        </Field>
      </div>
      <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
        La dépense est ajoutée à l’historique de l’actif et la prochaine échéance est planifiée automatiquement
        {rule ? ` (+${num(rule.interval)} ${rule.trigger === 'km' ? 'km' : 'h'} ou dans 180 jours).` : '.'}
      </p>
    </Modal>
  )
}

function PlanModal({ onClose }: { onClose: () => void }) {
  const { state, addMaintenance } = useStore()
  const toast = useToast()
  const [f, setF] = useState({ assetId: '', type: 'Vidange et filtres', trigger: 'date' as MaintenanceTrigger, dueDate: toInputDate(addDays(todayIso(), 14)), dueMeter: '', responsible: state.drivers[0]?.name ?? '', cost: '70000' })
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  const a = state.assets.find((x) => x.id === f.assetId)
  const save = () => {
    if (!f.assetId) return toast.error('Sélectionnez un actif.')
    if (!f.type.trim()) return toast.error('Indiquez le type d’opération.')
    addMaintenance({ assetId: f.assetId, type: f.type.trim(), trigger: f.trigger, dueDate: fromInputDate(f.dueDate), dueMeter: f.dueMeter ? Number(f.dueMeter) : undefined, responsible: f.responsible, cost: Number(f.cost) || 0 })
    toast.success(`Entretien planifié sur ${f.assetId} le ${fmtDate(fromInputDate(f.dueDate))}`)
    onClose()
  }
  return (
    <Modal open wide onClose={onClose} title="Planifier un entretien" footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save}>Planifier</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Actif" className="sm:col-span-2">
          <Select value={f.assetId} onChange={(e) => set('assetId', e.target.value)}>
            <option value="">Sélectionner un actif…</option>
            {state.assets.map((x) => (
              <option key={x.id} value={x.id}>
                {x.id} — {x.brand} {x.model}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Type d’opération">
          <Input value={f.type} onChange={(e) => set('type', e.target.value)} list="maint-types" />
          <datalist id="maint-types">
            {['Vidange et filtres', 'Révision générale', 'Contrôle des freins', 'Entretien 250 h', 'Révision annuelle', 'Remplacement des pneumatiques', 'Contrôle climatisation'].map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </Field>
        <Field label="Déclencheur">
          <Select value={f.trigger} onChange={(e) => set('trigger', e.target.value)}>
            <option value="date">Date</option>
            <option value="km">Kilométrage</option>
            <option value="heures">Heures moteur</option>
          </Select>
        </Field>
        <Field label="Date prévue">
          <Input type="date" value={f.dueDate} onChange={(e) => set('dueDate', e.target.value)} />
        </Field>
        <Field label={`Échéance compteur (${meterUnit(a)})`} hint={a ? `Actuel : ${num(meterOf(a))} ${meterUnit(a)}` : undefined}>
          <Input type="number" min={0} value={f.dueMeter} onChange={(e) => set('dueMeter', e.target.value)} />
        </Field>
        <Field label="Responsable">
          <Select value={f.responsible} onChange={(e) => set('responsible', e.target.value)}>
            {state.drivers.slice(0, 12).map((d) => (
              <option key={d.id}>{d.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Coût estimé (FCFA)">
          <Input type="number" min={0} value={f.cost} onChange={(e) => set('cost', e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

function Rules() {
  const { state, updateRule } = useStore()
  const toast = useToast()
  const [values, setValues] = useState(() => Object.fromEntries(state.rules.map((r) => [r.id, String(r.interval)])))
  const unit = (t: MaintenanceTrigger) => (t === 'date' ? 'jours' : t === 'km' ? 'km' : 'heures')
  return (
    <Card className="mt-4">
      <CardHeader title="Règles de déclenchement" subtitle="Intervalles fictifs, appliqués lors de la planification de l’échéance suivante" action={<Settings2 className="size-4 text-slate-400" />} />
      <ul className="divide-y divide-line">
        {state.rules.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
            <ClipboardList className="hidden size-4 text-slate-400 sm:block" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-slate-800">{r.label}</span>
              <span className="block text-xs text-slate-500">
                {r.appliesTo === 'vehicule' ? 'Véhicules' : 'Engins et groupes'} · déclencheur : {TRIGGER_LABEL[r.trigger].toLowerCase()}
              </span>
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Tous les</span>
              <Input type="number" min={1} value={values[r.id]} onChange={(e) => setValues({ ...values, [r.id]: e.target.value })} className="w-28" />
              <span className="w-14 text-xs text-slate-500">{unit(r.trigger)}</span>
              <Button
                size="sm"
                disabled={Number(values[r.id]) === r.interval}
                onClick={() => {
                  const v = Number(values[r.id])
                  if (!v || v <= 0) return toast.error('L’intervalle doit être un nombre positif.')
                  updateRule(r.id, v)
                  toast.success(`Règle « ${r.label} » : tous les ${num(v)} ${unit(r.trigger)}`)
                }}
              >
                Enregistrer
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}
