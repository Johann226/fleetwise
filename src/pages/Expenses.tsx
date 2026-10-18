import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertTriangle, CalendarDays, Check, Clock, Droplets, Fuel, Gauge, Hash, Info, Paperclip, Plus, Receipt, Wallet, Wrench, X } from 'lucide-react'
import type { Expense, ExpenseCategory } from '../data/types'
import { useStore } from '../store/store'
import { useToast } from '../components/toast'
import { Badge, Button, Card, CardHeader, DL, Drawer, Kpi, PageHeader, Select, Tabs } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import { AssetLink, ExportButton, SearchInput } from '../components/common'
import { EXPENSE_CATEGORIES, ExpenseForm } from '../components/forms'
import { DAY, fcfa, fmtDate, num, num1 } from '../lib/format'
import { VALIDATION_LABEL, VALIDATION_TONE, assetMap, isMaintenanceCat, monthStart, sum, ytd } from '../lib/selectors'

type PeriodKey = '7' | '30' | '90' | 'annee' | 'tout'
const PERIODS: Record<PeriodKey, string> = { '7': '7 derniers jours', '30': '30 derniers jours', '90': '90 derniers jours', annee: 'Année en cours', tout: 'Tout l’historique' }
const startOf = (p: PeriodKey) => (p === 'tout' ? '' : p === 'annee' ? new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1)).toISOString() : new Date(Date.now() - Number(p) * DAY).toISOString())

export default function Expenses() {
  const { state } = useStore()
  const [params, setParams] = useSearchParams()
  const [adding, setAdding] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [period, setPeriod] = useState<PeriodKey>('annee')
  const [assetId, setAssetId] = useState('')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const category = params.get('categorie') ?? ''
  const tab = params.get('vue') === 'carburant' ? 'carburant' : 'toutes'
  const am = useMemo(() => assetMap(state), [state])

  const setCategory = (c: string) => {
    const next = new URLSearchParams(params)
    if (c) next.set('categorie', c)
    else next.delete('categorie')
    setParams(next, { replace: true })
  }
  const setTab = (t: 'toutes' | 'carburant') => {
    const next = new URLSearchParams(params)
    if (t === 'carburant') next.set('vue', 'carburant')
    else next.delete('vue')
    setParams(next, { replace: true })
  }

  const k = useMemo(() => {
    const y = ytd(state)
    const month = state.expenses.filter((e) => e.date >= monthStart() && e.status !== 'rejete')
    const pending = state.expenses.filter((e) => e.status === 'attente')
    return {
      month: sum(month),
      year: sum(y),
      fuel: sum(y.filter((e) => e.category === 'Carburant')),
      maint: sum(y.filter((e) => isMaintenanceCat(e.category))),
      other: sum(y.filter((e) => e.category !== 'Carburant' && !isMaintenanceCat(e.category))),
      count: month.length,
      pending: sum(pending),
      pendingCount: pending.length,
    }
  }, [state])

  const rows = useMemo(() => {
    const s = startOf(period)
    const t = q.trim().toLowerCase()
    return state.expenses.filter(
      (e) =>
        (!s || e.date >= s) &&
        (!category || e.category === category) &&
        (!assetId || e.assetId === assetId) &&
        (!status || e.status === status) &&
        (!t || [e.id, e.assetId, e.supplier, e.invoiceRef, e.description, am.get(e.assetId)?.plate].some((v) => v?.toLowerCase().includes(t))),
    )
  }, [state.expenses, period, category, assetId, status, q, am])

  const sel = state.expenses.find((e) => e.id === selected)

  return (
    <>
      <PageHeader
        title="Carburant et dépenses"
        description="Toutes les dépenses rattachées aux actifs, avec validation et justificatifs."
        actions={
          <>
            <ExportButton
              filename="depenses"
              headers={['Référence', 'Date', 'Actif', 'Catégorie', 'Fournisseur', 'Quantité', 'Prix unitaire', 'Montant (FCFA)', 'Statut', 'Justificatif', 'Facture', 'Description']}
              rows={() => rows.map((e) => [e.id, fmtDate(e.date), e.assetId, e.category, e.supplier, e.quantity ?? '', e.unitPrice ?? '', e.amount, VALIDATION_LABEL[e.status], e.receipt ? 'Oui' : 'Non', e.invoiceRef, e.description])}
            />
            <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
              Ajouter une dépense
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <Kpi icon={Wallet} tone="indigo" label="Dépenses du mois" value={fcfa(k.month)} />
        <Kpi icon={CalendarDays} label="Cumul de l’année" value={fcfa(k.year)} />
        <Kpi icon={Fuel} tone="blue" label="Carburant (année)" value={fcfa(k.fuel)} onClick={() => setCategory('Carburant')} />
        <Kpi icon={Wrench} label="Maintenance (année)" value={fcfa(k.maint)} />
        <Kpi icon={Receipt} tone="gray" label="Autres (année)" value={fcfa(k.other)} />
        <Kpi icon={Hash} tone="gray" label="Transactions du mois" value={num(k.count)} />
        <Kpi icon={Clock} tone="orange" label="En attente de validation" value={fcfa(k.pending)} hint={`${k.pendingCount} dépense(s)`} onClick={() => setStatus('attente')} />
      </div>

      <div className="mt-4">
        <Tabs
          tabs={[
            { id: 'toutes', label: 'Toutes les dépenses' },
            { id: 'carburant', label: 'Suivi du carburant' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>

      {tab === 'toutes' ? (
        <Card className="mt-4">
          <FilterBar>
            <SearchInput value={q} onChange={setQ} placeholder="Référence, fournisseur, facture…" />
            <Select value={period} onChange={(e) => setPeriod(e.target.value as PeriodKey)} className="sm:w-44">
              {(Object.keys(PERIODS) as PeriodKey[]).map((p) => (
                <option key={p} value={p}>
                  {PERIODS[p]}
                </option>
              ))}
            </Select>
            <Select value={assetId} onChange={(e) => setAssetId(e.target.value)} className="sm:w-52">
              <option value="">Tous les actifs</option>
              {state.assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id} — {a.brand} {a.model}
                </option>
              ))}
            </Select>
            <Select value={category} onChange={(e) => setCategory(e.target.value)} className="sm:w-48">
              <option value="">Toutes catégories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-40">
              <option value="">Tous statuts</option>
              <option value="valide">Validées</option>
              <option value="attente">En attente</option>
              <option value="rejete">Rejetées</option>
            </Select>
            <span className="tnum text-xs text-slate-500 sm:ml-auto">
              {num(rows.length)} ligne(s) · {fcfa(sum(rows.filter((e) => e.status !== 'rejete')))}
            </span>
          </FilterBar>
          <DataTable
            rows={rows}
            rowKey={(e) => e.id}
            onRowClick={(e) => setSelected(e.id)}
            initialSort={{ key: 'date', dir: 'desc' }}
            columns={[
              { key: 'id', header: 'Référence', sort: (e) => e.id, render: (e) => <span className="font-medium text-slate-900">{e.id}</span> },
              { key: 'date', header: 'Date', sort: (e) => e.date, render: (e) => fmtDate(e.date) },
              { key: 'asset', header: 'Actif', sort: (e) => e.assetId, render: (e) => <AssetLink asset={am.get(e.assetId)} id={e.assetId} /> },
              { key: 'cat', header: 'Catégorie', sort: (e) => e.category, render: (e) => e.category },
              { key: 'sup', header: 'Fournisseur', sort: (e) => e.supplier, hideOnMobile: true, render: (e) => e.supplier },
              { key: 'qty', header: 'Quantité', align: 'right', hideOnMobile: true, render: (e) => (e.quantity ? `${num(e.quantity)} L` : '—') },
              { key: 'amount', header: 'Montant', align: 'right', sort: (e) => e.amount, render: (e) => <span className="font-medium">{fcfa(e.amount)}</span> },
              { key: 'st', header: 'Validation', sort: (e) => e.status, render: (e) => <Badge tone={VALIDATION_TONE[e.status]}>{VALIDATION_LABEL[e.status]}</Badge> },
              { key: 'rec', header: 'Justificatif', render: (e) => (e.receipt ? <Paperclip className="size-4 text-slate-500" aria-label="Justificatif joint" /> : <span className="text-xs text-amber-600">Manquant</span>) },
            ]}
            mobileCard={(e) => (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-900">{e.category}</span>
                  <span className="tnum font-semibold">{fcfa(e.amount)}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {fmtDate(e.date)} · {e.assetId} · {e.supplier}
                  </span>
                  <Badge tone={VALIDATION_TONE[e.status]}>{VALIDATION_LABEL[e.status]}</Badge>
                </div>
              </div>
            )}
          />
        </Card>
      ) : (
        <FuelModule />
      )}

      {adding && <ExpenseForm open onClose={() => setAdding(false)} category={(category || undefined) as ExpenseCategory | undefined} />}
      {sel && <ExpenseDrawer e={sel} onClose={() => setSelected(null)} />}
    </>
  )
}

function ExpenseDrawer({ e, onClose }: { e: Expense; onClose: () => void }) {
  const { state, setExpenseStatus } = useStore()
  const toast = useToast()
  const a = state.assets.find((x) => x.id === e.assetId)
  const act = (s: Expense['status']) => {
    setExpenseStatus(e.id, s)
    toast.success(`Dépense ${e.id} ${s === 'valide' ? 'validée' : s === 'rejete' ? 'rejetée' : 'remise en attente'}`)
  }
  return (
    <Drawer
      open
      onClose={onClose}
      title={`Dépense ${e.id}`}
      subtitle={`${e.category} · ${fmtDate(e.date)}`}
      actions={
        e.status === 'attente' ? (
          <>
            <Button variant="success" icon={Check} onClick={() => act('valide')}>
              Valider
            </Button>
            <Button variant="danger" icon={X} onClick={() => act('rejete')}>
              Rejeter
            </Button>
          </>
        ) : (
          <Button onClick={() => act('attente')}>Remettre en attente</Button>
        )
      }
    >
      <div className="mb-4 flex items-center justify-between rounded-md bg-slate-50 px-4 py-3">
        <span className="tnum text-xl font-semibold text-slate-900">{fcfa(e.amount)}</span>
        <Badge tone={VALIDATION_TONE[e.status]}>{VALIDATION_LABEL[e.status]}</Badge>
      </div>
      <DL
        items={[
          ['Actif', <AssetLink asset={a} id={e.assetId} />],
          ['Catégorie', e.category],
          ['Fournisseur', e.supplier],
          ['Référence de facture', e.invoiceRef],
          ...(e.quantity ? ([['Quantité', `${num(e.quantity)} L`], ['Prix au litre', fcfa(e.unitPrice ?? 0)]] as [string, string][]) : []),
          ['Compteur', e.meter !== undefined ? `${num(e.meter)} ${a?.kind === 'equipement' ? 'h' : 'km'}` : '—'],
          ['Justificatif', e.receipt ? 'Joint (pièce fictive)' : 'Manquant'],
          ['Ordre de réparation', e.repairId ? <Link to={`/reparations/${e.repairId}`} className="text-brand-600 hover:underline">{e.repairId}</Link> : '—'],
        ]}
      />
      <div className="mt-4 text-sm text-slate-600">{e.description}</div>
    </Drawer>
  )
}

function FuelModule() {
  const { state } = useStore()
  const [period, setPeriod] = useState<PeriodKey>('annee')
  const [kind, setKind] = useState<'' | 'vehicule' | 'equipement'>('')
  const am = useMemo(() => assetMap(state), [state])

  const d = useMemo(() => {
    const s = startOf(period)
    const fuel = state.expenses.filter((e) => e.category === 'Carburant' && e.status !== 'rejete' && (!s || e.date >= s) && (!kind || am.get(e.assetId)?.kind === kind))
    const liters = fuel.reduce((t, e) => t + (e.quantity ?? 0), 0)
    const amount = sum(fuel)
    const per = new Map<string, Expense[]>()
    fuel.forEach((e) => per.set(e.assetId, [...(per.get(e.assetId) ?? []), e]))
    const rows = [...per.entries()].map(([id, list]) => {
      const a = am.get(id)!
      const pts = list.filter((e) => e.meter !== undefined).sort((x, y) => x.date.localeCompare(y.date))
      const usage = pts.length > 1 ? (pts[pts.length - 1].meter ?? 0) - (pts[0].meter ?? 0) : 0
      const l = list.reduce((t, e) => t + (e.quantity ?? 0), 0)
      const amt = sum(list)
      // Le dernier plein n'est pas encore consommé sur la distance mesurée
      const consumed = pts.slice(0, -1).reduce((t, e) => t + (e.quantity ?? 0), 0)
      const rate = usage > 0 ? (a.kind === 'vehicule' ? (consumed / usage) * 100 : consumed / usage) : 0
      return { id, a, fills: list.length, liters: l, amount: amt, usage, rate, costPerUnit: usage > 0 ? amt / usage : 0, flag: false, ratio: 0 }
    })
    // Signal de consommation atypique : taux > 1,4 × la médiane de la catégorie (au moins 3 actifs comparables)
    const byCat = new Map<string, number[]>()
    rows.forEach((r) => r.rate > 0 && byCat.set(r.a.category, [...(byCat.get(r.a.category) ?? []), r.rate]))
    rows.forEach((r) => {
      const vals = [...(byCat.get(r.a.category) ?? [])].sort((x, y) => x - y)
      if (vals.length < 3 || !r.rate) return
      const median = vals[Math.floor(vals.length / 2)]
      r.ratio = r.rate / median
      r.flag = r.ratio > 1.4
    })
    const vehRows = rows.filter((r) => r.a.kind === 'vehicule' && r.usage > 0)
    const vehAmount = vehRows.reduce((t, r) => t + r.amount, 0)
    const vehKm = vehRows.reduce((t, r) => t + r.usage, 0)
    return { fuel, liters, amount, avgPrice: liters ? amount / liters : 0, costPerKm: vehKm ? vehAmount / vehKm : 0, rows, flagged: rows.filter((r) => r.flag) }
  }, [state.expenses, period, kind, am])

  return (
    <>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Select value={period} onChange={(e) => setPeriod(e.target.value as PeriodKey)} className="sm:w-48">
          {(Object.keys(PERIODS) as PeriodKey[]).map((p) => (
            <option key={p} value={p}>
              {PERIODS[p]}
            </option>
          ))}
        </Select>
        <Select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className="sm:w-48">
          <option value="">Véhicules et équipements</option>
          <option value="vehicule">Véhicules</option>
          <option value="equipement">Équipements</option>
        </Select>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi icon={Droplets} tone="blue" label="Volume" value={`${num(d.liters)} L`} hint={`${num(d.fuel.length)} pleins`} />
        <Kpi icon={Fuel} label="Montant" value={fcfa(d.amount)} />
        <Kpi icon={Receipt} tone="gray" label="Prix moyen au litre" value={fcfa(d.avgPrice)} />
        <Kpi icon={Gauge} tone="indigo" label="Coût moyen au km" value={d.costPerKm ? fcfa(d.costPerKm) : '—'} hint="Véhicules, carburant seul" />
        <Kpi icon={AlertTriangle} tone="orange" label="Consommations à vérifier" value={num(d.flagged.length)} />
      </div>

      {d.flagged.length > 0 && (
        <Card className="mt-4">
          <CardHeader title="Consommations atypiques à examiner" subtitle="Signal statistique, pas un constat : charge, itinéraire, état du moteur ou erreur de saisie peuvent l’expliquer." />
          <ul className="divide-y divide-line">
            {d.flagged.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <AlertTriangle className="size-4 shrink-0 text-amber-500" />
                <span className="min-w-0 flex-1">
                  <Link to={`/${r.a.kind === 'vehicule' ? 'parc' : 'equipements'}/${r.id}`} className="font-medium text-slate-800 hover:underline">
                    {r.id} — {r.a.brand} {r.a.model}
                  </Link>
                  <span className="block text-xs text-slate-500">
                    {num1(r.rate)} {r.a.kind === 'vehicule' ? 'L/100 km' : 'L/h'}, soit {num1(r.ratio)} × la médiane de la catégorie « {r.a.category} »
                  </span>
                </span>
                <span className="tnum text-slate-600">{fcfa(r.amount)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mt-4">
        <CardHeader
          title="Consommation par actif"
          subtitle={PERIODS[period]}
          action={
            <ExportButton
              filename="consommation-carburant"
              headers={['Actif', 'Catégorie', 'Pleins', 'Litres', 'Montant (FCFA)', 'Distance ou heures', 'Consommation', 'Coût par km ou heure']}
              rows={() => d.rows.map((r) => [r.id, r.a.category, r.fills, r.liters, r.amount, r.usage, r.rate ? Number(r.rate.toFixed(1)) : '', r.costPerUnit ? Math.round(r.costPerUnit) : ''])}
            />
          }
        />
        <DataTable
          rows={d.rows}
          rowKey={(r) => r.id}
          initialSort={{ key: 'amount', dir: 'desc' }}
          columns={[
            { key: 'id', header: 'Actif', sort: (r) => r.id, render: (r) => <AssetLink asset={r.a} /> },
            { key: 'cat', header: 'Catégorie', sort: (r) => r.a.category, render: (r) => r.a.category },
            { key: 'fills', header: 'Pleins', align: 'right', sort: (r) => r.fills, render: (r) => r.fills },
            { key: 'l', header: 'Litres', align: 'right', sort: (r) => r.liters, render: (r) => num(r.liters) },
            { key: 'amount', header: 'Montant', align: 'right', sort: (r) => r.amount, render: (r) => <span className="font-medium">{fcfa(r.amount)}</span> },
            { key: 'usage', header: 'Distance / heures', align: 'right', sort: (r) => r.usage, render: (r) => (r.usage ? `${num(r.usage)} ${r.a.kind === 'vehicule' ? 'km' : 'h'}` : '—') },
            { key: 'rate', header: 'Consommation', align: 'right', sort: (r) => r.rate, render: (r) => (r.rate ? <span className={r.flag ? 'font-medium text-amber-600' : ''}>{num1(r.rate)} {r.a.kind === 'vehicule' ? 'L/100' : 'L/h'}</span> : '—') },
            { key: 'cpu', header: 'Coût / km ou h', align: 'right', sort: (r) => r.costPerUnit, render: (r) => (r.costPerUnit ? fcfa(r.costPerUnit) : '—') },
          ]}
        />
        <div className="flex items-center gap-2 border-t border-line px-4 py-2.5 text-xs text-slate-500">
          <Info className="size-3.5" /> Distance et heures déduites des relevés de compteur saisis lors des pleins.
        </div>
      </Card>
    </>
  )
}
