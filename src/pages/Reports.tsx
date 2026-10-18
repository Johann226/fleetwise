import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { clsx } from 'clsx'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, Tooltip, XAxis, YAxis } from 'recharts'
import { Info, Printer } from 'lucide-react'
import type { DemoState, Expense, Session } from '../data/types'
import { useStore } from '../store/store'
import { Button, Card, CardHeader, PageHeader, Select } from '../components/ui'
import { DataTable } from '../components/DataTable'
import type { Column } from '../components/DataTable'
import { ExportButton } from '../components/common'
import { C, ChartBox, FcfaTooltip, PALETTE, axisFcfa } from '../components/charts'
import { DAY, MONTHS, SANDBOX, fcfa, fmtDate, num, num1 } from '../lib/format'
import { visibleAffectations, visibleExpenses, visibleRepairs, visibleTrips, visibleVehicles } from '../lib/access'
import { AFF_LABEL, MAINT_LABEL, OPEN_REPAIR, PERIOD_LABEL, REPAIR_LABEL, assetLabel, garageName, garageStats, maintStatus, orgName, periodStart, repairSupplements, sum } from '../lib/selectors'
import type { Period } from '../lib/selectors'

type Fmt = 'fcfa' | 'num' | 'pct' | 'text' | 'dec'
type Row = Record<string, string | number>
interface Col {
  key: string
  header: string
  fmt: Fmt
}
interface ChartSpec {
  type: 'bar' | 'hbar' | 'stacked' | 'line' | 'pie'
  data: Row[]
  x: string
  series: { key: string; name: string; color?: string }[]
  unit?: string
}
interface Report {
  id: string
  title: string
  desc: string
  cols: Col[]
  rows: Row[]
  chart?: ChartSpec
  link?: (r: Row) => string | undefined
}

const fmtCell = (v: string | number, f: Fmt) => (typeof v === 'string' ? v : f === 'fcfa' ? fcfa(v) : f === 'pct' ? `${num1(v)} %` : f === 'dec' ? num1(v) : num(v))
const REPAIR_CATS = ['Réparation', 'Entretien préventif', 'Pneumatiques', 'Batterie', 'Pièces détachées']

function buildReports(s: DemoState, sess: Session, period: Period): Report[] {
  const start = periodStart(period)
  const vehicles = visibleVehicles(s, sess)
  const vm = new Map(vehicles.map((v) => [v.id, v]))
  const E = visibleExpenses(s, sess).filter((e) => e.date >= start && e.status !== 'rejete')
  const total = sum(E)
  const split = (list: Expense[]) => ({ fuel: sum(list.filter((e) => e.category === 'Carburant')), maint: sum(list.filter((e) => REPAIR_CATS.includes(e.category))), other: sum(list.filter((e) => e.category !== 'Carburant' && !REPAIR_CATS.includes(e.category))) })
  const group = (key: (e: Expense) => string) => {
    const m = new Map<string, Expense[]>()
    E.forEach((e) => m.set(key(e), [...(m.get(key(e)) ?? []), e]))
    return m
  }
  const byVeh = group((e) => e.assetId)
  const perVehicle = [...byVeh.entries()].map(([id, l]) => ({ id, label: assetLabel(s.assets.find((v) => v.id === id)), owner: orgName(s, s.assets.find((v) => v.id === id)?.ownerOrgId), ...split(l), total: sum(l) })).sort((a, b) => b.total - a.total)
  const byCat = [...group((e) => e.category).entries()].map(([c, l]) => ({ cat: c, count: l.length, amount: sum(l), share: (sum(l) / Math.max(1, total)) * 100 })).sort((a, b) => b.amount - a.amount)
  const months = [...group((e) => e.date.slice(0, 7)).entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, l]) => ({ mois: `${MONTHS[Number(k.slice(5, 7)) - 1]} ${k.slice(2, 4)}`, ...split(l), total: sum(l) }))
  const repairs = visibleRepairs(s, sess).filter((r) => r.date >= start)
  const repRows = repairs.map((r) => ({ id: r.id, date: fmtDate(r.date), veh: r.assetId, garage: garageName(s, r.garageId), status: REPAIR_LABEL[r.status], quote: r.quote ?? 0, approved: r.approved ?? 0, invoiced: r.invoiced ?? 0, gap: repairSupplements(r) })).sort((a, b) => String(b.id).localeCompare(String(a.id)))
  const gaps = repairs.filter((r) => r.invoiced !== undefined && r.quote !== undefined && r.invoiced > r.quote).map((r) => ({ id: r.id, veh: r.assetId, garage: garageName(s, r.garageId), quote: r.quote ?? 0, invoiced: r.invoiced ?? 0, gap: (r.invoiced ?? 0) - (r.quote ?? 0), pct: (((r.invoiced ?? 0) - (r.quote ?? 0)) / Math.max(1, r.quote ?? 1)) * 100, status: REPAIR_LABEL[r.status] }))
  const immob = vehicles
    .filter((v) => v.status === 'immobilise' || v.status === 'maintenance')
    .map((v) => {
      const rep = s.repairs.find((r) => r.assetId === v.id && OPEN_REPAIR.includes(r.status))
      return { id: v.id, label: assetLabel(v), owner: orgName(s, v.ownerOrgId), statut: v.status === 'immobilise' ? 'Immobilisé' : 'En maintenance', since: fmtDate(v.statusSince), days: Math.max(0, Math.round((Date.now() - new Date(v.statusSince).getTime()) / DAY)), cause: rep ? `${rep.id} — ${rep.description}` : (v.statusReason ?? '—') }
    })
    .sort((a, b) => b.days - a.days)
  const prev = s.maintenance
    .filter((t) => vm.has(t.assetId) && t.status !== 'realise')
    .map((t) => ({ t, v: vm.get(t.assetId)!, st: maintStatus(t, vm.get(t.assetId)) }))
    .filter((x) => x.st === 'retard' || x.st === 'proche')
    .map((x) => ({ id: x.v.id, label: assetLabel(x.v), type: x.t.type, due: fmtDate(x.t.dueDate), dueKm: x.t.dueKm ?? 0, km: x.v.mileage, st: MAINT_LABEL[x.st] }))
  const affs = visibleAffectations(s, sess).map((a) => ({ id: a.id, veh: a.vehicleId, owner: orgName(s, a.ownerOrgId), benef: orgName(s, a.beneficiaryOrgId), start: fmtDate(a.start), end: fmtDate(a.end ?? a.closedAt), status: AFF_LABEL[a.status] }))
  const trips = visibleTrips(s, sess).filter((t) => t.start >= start)
  const usage = vehicles
    .map((v) => {
      const l = trips.filter((t) => t.vehicleId === v.id)
      const km = l.reduce((x, t) => x + (t.kmEnd !== undefined ? t.kmEnd - t.kmStart : 0), 0)
      const cost = sum(byVeh.get(v.id) ?? [])
      return { id: v.id, label: assetLabel(v), trips: l.length, km, pax: l.reduce((x, t) => x + t.passengers, 0), cost, perKm: km ? cost / km : 0 }
    })
    .filter((r) => r.trips > 0)
    .sort((a, b) => b.km - a.km)
  const owners = s.organizations
    .filter((o) => s.assets.some((v) => v.ownerOrgId === o.id))
    .map((o) => {
      const own = s.assets.filter((v) => v.ownerOrgId === o.id && v.status !== 'sorti')
      return { org: o.short, name: o.name, n: own.length, lent: own.filter((v) => v.holderOrgId).length, immo: own.filter((v) => v.status === 'immobilise').length, cost: sum(E.filter((e) => e.orgId === o.id)) }
    })
  const vlink = (r: Row) => (vm.has(String(r.id)) ? `/parc/${r.id}` : undefined)
  const rlink = (r: Row) => `/reparations/${r.id}`
  const out: Report[] = [
    { id: 'cout-vehicule', title: 'Coût par véhicule', desc: 'Carburant, réparations et entretien, autres dépenses', cols: [{ key: 'id', header: 'Véhicule', fmt: 'text' }, { key: 'label', header: 'Modèle', fmt: 'text' }, { key: 'owner', header: 'Propriétaire', fmt: 'text' }, { key: 'fuel', header: 'Carburant', fmt: 'fcfa' }, { key: 'maint', header: 'Réparations et entretien', fmt: 'fcfa' }, { key: 'other', header: 'Autres', fmt: 'fcfa' }, { key: 'total', header: 'Total', fmt: 'fcfa' }], rows: perVehicle, link: vlink, chart: { type: 'stacked', data: perVehicle.slice(0, 12), x: 'id', series: [{ key: 'fuel', name: 'Carburant', color: C.fuel }, { key: 'maint', name: 'Réparations et entretien', color: C.maint }, { key: 'other', name: 'Autres', color: C.other }] } },
    { id: 'categories', title: 'Dépenses par catégorie', desc: 'Répartition des montants', cols: [{ key: 'cat', header: 'Catégorie', fmt: 'text' }, { key: 'count', header: 'Opérations', fmt: 'num' }, { key: 'amount', header: 'Montant', fmt: 'fcfa' }, { key: 'share', header: 'Part', fmt: 'pct' }], rows: byCat, chart: { type: 'pie', data: byCat, x: 'cat', series: [{ key: 'amount', name: 'Montant' }] } },
    { id: 'mois', title: 'Dépenses mensuelles', desc: 'Évolution par mois', cols: [{ key: 'mois', header: 'Mois', fmt: 'text' }, { key: 'fuel', header: 'Carburant', fmt: 'fcfa' }, { key: 'maint', header: 'Réparations et entretien', fmt: 'fcfa' }, { key: 'other', header: 'Autres', fmt: 'fcfa' }, { key: 'total', header: 'Total', fmt: 'fcfa' }], rows: months, chart: { type: 'stacked', data: months, x: 'mois', series: [{ key: 'fuel', name: 'Carburant', color: C.fuel }, { key: 'maint', name: 'Réparations et entretien', color: C.maint }, { key: 'other', name: 'Autres', color: C.other }] } },
    ...(sess.role === 'centrale' ? [{ id: 'organisations', title: 'Parc par organisation', desc: 'Véhicules possédés, mis à disposition, immobilisés et dépenses', cols: [{ key: 'org', header: 'Sigle', fmt: 'text' as Fmt }, { key: 'name', header: 'Organisation', fmt: 'text' as Fmt }, { key: 'n', header: 'Véhicules', fmt: 'num' as Fmt }, { key: 'lent', header: 'Mis à disposition', fmt: 'num' as Fmt }, { key: 'immo', header: 'Immobilisés', fmt: 'num' as Fmt }, { key: 'cost', header: 'Dépenses réglées', fmt: 'fcfa' as Fmt }], rows: owners, chart: { type: 'bar' as const, data: owners, x: 'org', series: [{ key: 'cost', name: 'Dépenses', color: C.maint }] } }] : []),
    { id: 'reparations', title: 'Historique des réparations', desc: 'Devis initial, suppléments, montant autorisé et facture', cols: [{ key: 'id', header: 'Dossier', fmt: 'text' }, { key: 'date', header: 'Date', fmt: 'text' }, { key: 'veh', header: 'Véhicule', fmt: 'text' }, { key: 'garage', header: 'Garage', fmt: 'text' }, { key: 'status', header: 'Statut', fmt: 'text' }, { key: 'quote', header: 'Devis', fmt: 'fcfa' }, { key: 'approved', header: 'Approuvé', fmt: 'fcfa' }, { key: 'invoiced', header: 'Facturé', fmt: 'fcfa' }, { key: 'gap', header: 'Suppléments autorisés', fmt: 'fcfa' }], rows: repRows, link: rlink },
    { id: 'ecarts', title: 'Écarts facture / devis initial', desc: 'Factures supérieures au devis initial (suppléments autorisés compris)', cols: [{ key: 'id', header: 'Dossier', fmt: 'text' }, { key: 'veh', header: 'Véhicule', fmt: 'text' }, { key: 'garage', header: 'Garage', fmt: 'text' }, { key: 'quote', header: 'Devis', fmt: 'fcfa' }, { key: 'invoiced', header: 'Facturé', fmt: 'fcfa' }, { key: 'gap', header: 'Écart', fmt: 'fcfa' }, { key: 'pct', header: 'Écart %', fmt: 'pct' }, { key: 'status', header: 'Statut', fmt: 'text' }], rows: gaps, link: rlink },
    { id: 'immobilises', title: 'Immobilisations', desc: 'Véhicules immobilisés ou en maintenance, par durée', cols: [{ key: 'id', header: 'Véhicule', fmt: 'text' }, { key: 'label', header: 'Modèle', fmt: 'text' }, { key: 'owner', header: 'Propriétaire', fmt: 'text' }, { key: 'statut', header: 'Statut', fmt: 'text' }, { key: 'since', header: 'Depuis', fmt: 'text' }, { key: 'days', header: 'Jours', fmt: 'num' }, { key: 'cause', header: 'Cause', fmt: 'text' }], rows: immob, link: vlink },
    { id: 'preventif', title: 'Entretiens en retard ou proches', desc: 'Échéances par date ou kilométrage', cols: [{ key: 'id', header: 'Véhicule', fmt: 'text' }, { key: 'label', header: 'Modèle', fmt: 'text' }, { key: 'type', header: 'Intervention', fmt: 'text' }, { key: 'due', header: 'Échéance', fmt: 'text' }, { key: 'dueKm', header: 'Échéance km', fmt: 'num' }, { key: 'km', header: 'Km actuel', fmt: 'num' }, { key: 'st', header: 'Statut', fmt: 'text' }], rows: prev, link: vlink },
    { id: 'affectations', title: 'Affectations', desc: 'Mises à disposition entre organisations (tout l’historique)', cols: [{ key: 'id', header: 'N°', fmt: 'text' }, { key: 'veh', header: 'Véhicule', fmt: 'text' }, { key: 'owner', header: 'Propriétaire', fmt: 'text' }, { key: 'benef', header: 'Bénéficiaire', fmt: 'text' }, { key: 'start', header: 'Début', fmt: 'text' }, { key: 'end', header: 'Fin', fmt: 'text' }, { key: 'status', header: 'Statut', fmt: 'text' }], rows: affs },
    { id: 'utilisation', title: 'Utilisation des véhicules', desc: 'Déplacements déclarés, kilomètres et coût au km', cols: [{ key: 'id', header: 'Véhicule', fmt: 'text' }, { key: 'label', header: 'Modèle', fmt: 'text' }, { key: 'trips', header: 'Déplacements', fmt: 'num' }, { key: 'km', header: 'Km parcourus', fmt: 'num' }, { key: 'pax', header: 'Passagers', fmt: 'num' }, { key: 'cost', header: 'Dépenses', fmt: 'fcfa' }, { key: 'perKm', header: 'Coût / km', fmt: 'fcfa' }], rows: usage, link: vlink },
  ]
  if (sess.role === 'centrale') {
    const gs = s.garages.map((g) => {
      const st = garageStats(g, s.repairs)
      return { name: g.name, count: st.count, open: st.open, billed: st.invoiced, overruns: st.overruns, delay: st.measuredDelay ? Math.round(st.measuredDelay) : 0, ok: g.validated ? 'Oui' : 'Non' }
    })
    out.push({ id: 'garages', title: 'Activité des garages', desc: 'Dossiers, montants facturés, factures supérieures au devis initial et délais mesurés', cols: [{ key: 'name', header: 'Garage', fmt: 'text' }, { key: 'count', header: 'Dossiers', fmt: 'num' }, { key: 'open', header: 'Ouverts', fmt: 'num' }, { key: 'billed', header: 'Facturé', fmt: 'fcfa' }, { key: 'overruns', header: 'Factures > devis', fmt: 'num' }, { key: 'delay', header: 'Délai mesuré (j)', fmt: 'num' }, { key: 'ok', header: 'Validé', fmt: 'text' }], rows: gs })
  }
  return out
}

function ReportChart({ c }: { c: ChartSpec }) {
  const tip = <Tooltip content={<FcfaTooltip unit={c.unit} />} cursor={{ fill: '#f1f5f9' }} />
  const yFmt = c.unit ? (v: number) => num(v) : axisFcfa
  if (!c.data.length) return null
  if (c.type === 'pie')
    return (
      <ChartBox height={280}>
        <PieChart>
          <Pie data={c.data} dataKey={c.series[0].key} nameKey={c.x} innerRadius={60} outerRadius={100} paddingAngle={1.5}>
            {c.data.map((_, i) => (
              <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
            ))}
          </Pie>
          {tip}
          <Legend iconType="circle" iconSize={8} layout="vertical" align="right" verticalAlign="middle" />
        </PieChart>
      </ChartBox>
    )
  if (c.type === 'line')
    return (
      <ChartBox>
        <LineChart data={c.data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#eef2f6" vertical={false} />
          <XAxis dataKey={c.x} tickLine={false} axisLine={false} />
          <YAxis tickFormatter={yFmt} tickLine={false} axisLine={false} width={52} />
          {tip}
          {c.series.map((s) => (
            <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color ?? C.fuel} strokeWidth={2.2} dot={{ r: 3 }} />
          ))}
        </LineChart>
      </ChartBox>
    )
  if (c.type === 'hbar')
    return (
      <ChartBox height={Math.max(160, c.data.length * 28 + 30)}>
        <BarChart data={c.data} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
          <XAxis type="number" tickFormatter={yFmt} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey={c.x} width={80} tickLine={false} axisLine={false} />
          {tip}
          {c.series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color ?? C.maint} radius={[0, 3, 3, 0]} />
          ))}
        </BarChart>
      </ChartBox>
    )
  return (
    <ChartBox>
      <BarChart data={c.data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#eef2f6" vertical={false} />
        <XAxis dataKey={c.x} tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 10.5 }} />
        <YAxis tickFormatter={yFmt} tickLine={false} axisLine={false} width={52} />
        {tip}
        {c.series.length > 1 && <Legend iconType="circle" iconSize={8} />}
        {c.series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.name} stackId={c.type === 'stacked' ? 'a' : undefined} fill={s.color ?? PALETTE[i]} radius={c.type === 'stacked' && i < c.series.length - 1 ? 0 : [3, 3, 0, 0]} />
        ))}
      </BarChart>
    </ChartBox>
  )
}

export default function Reports() {
  const { state } = useStore()
  const sess = state.session!
  const [period, setPeriod] = useState<Period>('annee')
  const [current, setCurrent] = useState('cout-vehicule')
  const reports = useMemo(() => buildReports(state, sess, period), [state, sess, period])
  const r = reports.find((x) => x.id === current) ?? reports[0]
  const columns: Column<Row>[] = r.cols.map((c, i) => ({
    key: c.key,
    header: c.header,
    align: c.fmt === 'text' ? 'left' : 'right',
    sort: (row) => row[c.key],
    className: c.key === 'cause' ? 'max-w-72 truncate' : undefined,
    render: (row) => {
      const v = fmtCell(row[c.key], c.fmt)
      const to = i === 0 && r.link?.(row)
      return to ? <Link to={to} className="font-medium text-brand-600 hover:underline">{v}</Link> : <span className={i === 0 ? 'font-medium text-slate-800' : undefined}>{v}</span>
    },
  }))
  return (
    <>
      <PageHeader
        title="Rapports et exports"
        description={sess.role === 'centrale' ? 'Rapports consolidés de toutes les organisations, calculés en direct et exportables en CSV.' : `Rapports limités au périmètre de ${orgName(state, sess.orgId)}, exportables en CSV.`}
        actions={
          <>
            <Select value={period} onChange={(e) => setPeriod(e.target.value as Period)} className="w-44">
              {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
                <option key={p} value={p}>
                  {PERIOD_LABEL[p]}
                </option>
              ))}
            </Select>
            {!SANDBOX && (
              <Button icon={Printer} onClick={() => window.print()}>
                Imprimer ou PDF
              </Button>
            )}
          </>
        }
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
        <div className="lg:hidden print:hidden">
          <Select value={r.id} onChange={(e) => setCurrent(e.target.value)}>
            {reports.map((x, i) => (
              <option key={x.id} value={x.id}>
                {i + 1}. {x.title}
              </option>
            ))}
          </Select>
        </div>
        <Card className="hidden self-start lg:block print:hidden">
          <nav className="p-1.5">
            {reports.map((x, i) => (
              <button key={x.id} onClick={() => setCurrent(x.id)} className={clsx('flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left text-[13px]', x.id === r.id ? 'bg-brand-50 font-medium text-ink-900' : 'text-slate-600 hover:bg-slate-50')}>
                <span className="tnum w-4 shrink-0 text-xs text-slate-400">{i + 1}</span>
                {x.title}
              </button>
            ))}
          </nav>
        </Card>
        <Card className="min-w-0">
          <CardHeader title={r.title} subtitle={`${r.desc} · ${PERIOD_LABEL[period]}`} action={<ExportButton label="CSV" filename={`rapport-${r.id}`} headers={r.cols.map((c) => c.header)} rows={() => r.rows.map((row) => r.cols.map((c) => row[c.key]))} />} />
          {r.chart && r.rows.length > 0 && (
            <div className="border-b border-line p-3">
              <ReportChart c={r.chart} />
            </div>
          )}
          <DataTable key={r.id + period} rows={r.rows} columns={columns} rowKey={(row) => String(row[r.cols[0].key]) + String(row[r.cols[1].key])} pageSize={12} emptyText="Aucune donnée pour cette période." />
          <div className="flex items-center gap-2 border-t border-line px-4 py-2.5 text-xs text-slate-500">
            <Info className="size-3.5 shrink-0" /> Dépenses rejetées exclues. Seules les données de votre périmètre sont prises en compte.
          </div>
        </Card>
      </div>
    </>
  )
}
