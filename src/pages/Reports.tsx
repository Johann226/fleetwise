import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { clsx } from 'clsx'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, Info, Lightbulb } from 'lucide-react'
import type { Asset, DemoState, Expense } from '../data/types'
import { useStore } from '../store/store'
import { Card, CardHeader, PageHeader, Select, toneBg, toneText } from '../components/ui'
import { DataTable } from '../components/DataTable'
import type { Column } from '../components/DataTable'
import { ExportButton } from '../components/common'
import { C, ChartBox, FcfaTooltip, PALETTE, axisFcfa } from '../components/charts'
import { DAY, MONTHS, fcfa, fmtDate, num, num1 } from '../lib/format'
import { OPEN_REPAIR, PERIOD_LABEL, assetLabel, assetMap, buildInsights, garageStats, inPeriod, isMaintenanceCat, periodStart, repairOverrun, sum, taskOverdue } from '../lib/selectors'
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
const pathOf = (a?: Asset) => (a ? `/${a.kind === 'vehicule' ? 'parc' : 'equipements'}/${a.id}` : undefined)

function usage(list: Expense[]) {
  const m = list.map((e) => e.meter).filter((x): x is number => x !== undefined)
  return m.length > 1 ? Math.max(...m) - Math.min(...m) : 0
}

function buildReports(s: DemoState, period: Period, ok: (a?: Asset) => boolean, groupBy: 'site' | 'service'): Report[] {
  const siteWord = s.settings.profile === 'C' ? 'brigade' : 'site'
  const am = assetMap(s)
  const E = inPeriod(s, period).filter((e) => ok(am.get(e.assetId)))
  const assets = s.assets.filter((a) => ok(a))
  const byAsset = new Map<string, Expense[]>()
  E.forEach((e) => byAsset.set(e.assetId, [...(byAsset.get(e.assetId) ?? []), e]))
  const total = sum(E)
  const split = (list: Expense[]) => ({ fuel: sum(list.filter((e) => e.category === 'Carburant')), maint: sum(list.filter((e) => isMaintenanceCat(e.category))), other: sum(list.filter((e) => e.category !== 'Carburant' && !isMaintenanceCat(e.category))) })
  const group = <K extends string>(key: (e: Expense) => K) => {
    const m = new Map<K, Expense[]>()
    E.forEach((e) => m.set(key(e), [...(m.get(key(e)) ?? []), e]))
    return m
  }
  const monthKey = (iso: string) => iso.slice(0, 7)
  const monthLabel = (k: string) => `${MONTHS[Number(k.slice(5, 7)) - 1]} ${k.slice(2, 4)}`
  const months = [...group((e) => monthKey(e.date)).entries()].sort((a, b) => a[0].localeCompare(b[0]))

  // 1. Coût total par actif
  const perAsset = assets
    .map((a) => {
      const list = byAsset.get(a.id) ?? []
      const x = split(list)
      return { id: a.id, label: assetLabel(a), cat: a.category, fuel: x.fuel, maint: x.maint, other: x.other, total: sum(list) }
    })
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total)

  // 2. Par catégorie de dépense
  const byCat = [...group((e) => e.category).entries()].map(([c, l]) => ({ cat: c, count: l.length, amount: sum(l), share: (sum(l) / Math.max(1, total)) * 100 })).sort((a, b) => b.amount - a.amount)

  // 4. Par site ou service
  const bySite = [...group((e) => am.get(e.assetId)?.[groupBy] ?? '—').entries()].map(([k, l]) => ({ k, assets: new Set(l.map((e) => e.assetId)).size, ...split(l), total: sum(l) })).sort((a, b) => b.total - a.total)

  // 5. Maintenance par catégorie d'actif
  const assetCats = [...new Set(assets.map((a) => a.category))]
  const maintByAssetCat = assetCats
    .map((c) => {
      const ids = new Set(assets.filter((a) => a.category === c).map((a) => a.id))
      const m = sum(E.filter((e) => ids.has(e.assetId) && isMaintenanceCat(e.category)))
      return { cat: c, n: ids.size, maint: m, avg: m / Math.max(1, ids.size) }
    })
    .sort((a, b) => b.maint - a.maint)

  // 6. Carburant
  const fuel = E.filter((e) => e.category === 'Carburant')
  const fuelByCat = assetCats
    .map((c) => {
      const l = fuel.filter((e) => am.get(e.assetId)?.category === c)
      const liters = l.reduce((t, e) => t + (e.quantity ?? 0), 0)
      return { cat: c, fills: l.length, liters, amount: sum(l), price: liters ? sum(l) / liters : 0 }
    })
    .filter((r) => r.fills)
    .sort((a, b) => b.amount - a.amount)
  const fuelMonths = months.map(([k, l]) => ({ mois: monthLabel(k), litres: l.filter((e) => e.category === 'Carburant').reduce((t, e) => t + (e.quantity ?? 0), 0) }))

  // 7. Immobilisés
  const immob = assets
    .filter((a) => a.status === 'immobilise' || a.status === 'maintenance')
    .map((a) => {
      const inc = s.incidents.find((i) => i.assetId === a.id && i.status !== 'clos')
      const rep = s.repairs.find((r) => r.assetId === a.id && OPEN_REPAIR.includes(r.status))
      return { id: a.id, label: assetLabel(a), statut: a.status === 'immobilise' ? 'Immobilisé' : 'En maintenance', since: fmtDate(a.statusSince), days: Math.max(0, Math.round((Date.now() - new Date(a.statusSince).getTime()) / DAY)), cause: inc ? `${inc.id} — ${inc.type}` : rep ? `${rep.id} — ${rep.description}` : 'Entretien en cours', cost: rep ? (rep.approved ?? rep.quote ?? rep.estimate) : (inc?.cost ?? 0) }
    })
    .sort((a, b) => b.days - a.days)

  // 8. Préventif réalisé ou en retard
  const start = periodStart(period)
  const prev = assetCats
    .map((c) => {
      const ids = new Set(assets.filter((a) => a.category === c).map((a) => a.id))
      const tasks = s.maintenance.filter((t) => ids.has(t.assetId))
      const done = tasks.filter((t) => t.status === 'realise' && (t.doneDate ?? '') >= start).length
      const late = tasks.filter((t) => taskOverdue(t, am.get(t.assetId))).length
      const planned = tasks.filter((t) => t.status !== 'realise' && !taskOverdue(t, am.get(t.assetId))).length
      return { cat: c, done, planned, late, rate: ((done + planned) / Math.max(1, done + planned + late)) * 100 }
    })
    .sort((a, b) => b.late - a.late || b.done - a.done)

  // 9. Réparations répétées (12 mois)
  const since = new Date(Date.now() - 365 * DAY).toISOString()
  const repeated = assets
    .map((a) => {
      const ors = s.repairs.filter((r) => r.assetId === a.id && r.status !== 'refuse' && r.status !== 'brouillon' && r.date >= since)
      const inv = s.expenses.filter((e) => e.assetId === a.id && e.category === 'Réparation' && e.status !== 'rejete' && e.date >= since)
      return { id: a.id, label: assetLabel(a), ors: ors.length, invoices: inv.length, amount: sum(inv), last: fmtDate(ors.map((r) => r.date).sort().pop() ?? inv.map((e) => e.date).sort().pop()) }
    })
    .filter((r) => r.ors >= 2 || r.invoices >= 4)
    .sort((a, b) => b.ors - a.ors || b.invoices - a.invoices)

  // 10. Garages
  const garages = s.garages
    .map((g) => {
      const st = garageStats(g, s.repairs)
      const withInv = st.list.filter((r) => r.invoiced !== undefined && r.approved)
      const gap = withInv.length ? (withInv.reduce((t, r) => t + repairOverrun(r) / (r.approved ?? 1), 0) / withInv.length) * 100 : 0
      const billed = sum(E.filter((e) => e.supplier === g.name))
      return { name: g.name, count: st.count, billed, delay: g.avgDelay, rating: g.rating, gap, agree: g.validated ? 'Oui' : 'Non' }
    })
    .sort((a, b) => b.billed - a.billed)

  // 11 et 12. Coût par km / par heure
  const unitCost = (kind: Asset['kind']) =>
    assets
      .filter((a) => a.kind === kind)
      .map((a) => {
        const list = byAsset.get(a.id) ?? []
        const u = usage(list)
        const t = sum(list)
        return { id: a.id, label: assetLabel(a), cat: a.category, usage: u, total: t, unit: u ? t / u : 0 }
      })
      .filter((r) => r.usage > 0)
      .sort((a, b) => b.unit - a.unit)
  const perKm = unitCost('vehicule')
  const perHour = unitCost('equipement')
  const avgBy = (rows: { cat: string; usage: number; total: number }[]) =>
    [...new Set(rows.map((r) => r.cat))].map((c) => {
      const l = rows.filter((r) => r.cat === c)
      return { cat: c, value: Math.round(l.reduce((t, r) => t + r.total, 0) / Math.max(1, l.reduce((t, r) => t + r.usage, 0))) }
    })

  const link = (r: Row) => pathOf(am.get(String(r.id)))

  return [
    {
      id: 'cout-actif',
      title: 'Coût total par véhicule ou équipement',
      desc: 'Carburant, maintenance et autres dépenses validées ou en attente, par actif.',
      cols: [
        { key: 'id', header: 'Actif', fmt: 'text' },
        { key: 'label', header: 'Modèle', fmt: 'text' },
        { key: 'cat', header: 'Catégorie', fmt: 'text' },
        { key: 'fuel', header: 'Carburant', fmt: 'fcfa' },
        { key: 'maint', header: 'Maintenance', fmt: 'fcfa' },
        { key: 'other', header: 'Autres', fmt: 'fcfa' },
        { key: 'total', header: 'Total', fmt: 'fcfa' },
      ],
      rows: perAsset,
      link,
      chart: { type: 'hbar', data: perAsset.slice(0, 10), x: 'id', series: [{ key: 'total', name: 'Coût total' }] },
    },
    {
      id: 'categories',
      title: 'Dépenses par catégorie',
      desc: 'Répartition des montants par nature de dépense.',
      cols: [
        { key: 'cat', header: 'Catégorie', fmt: 'text' },
        { key: 'count', header: 'Transactions', fmt: 'num' },
        { key: 'amount', header: 'Montant', fmt: 'fcfa' },
        { key: 'share', header: 'Part', fmt: 'pct' },
      ],
      rows: byCat,
      chart: { type: 'pie', data: byCat, x: 'cat', series: [{ key: 'amount', name: 'Montant' }] },
    },
    {
      id: 'mois',
      title: 'Dépenses par mois',
      desc: 'Évolution mensuelle du carburant, de la maintenance et des autres dépenses.',
      cols: [
        { key: 'mois', header: 'Mois', fmt: 'text' },
        { key: 'fuel', header: 'Carburant', fmt: 'fcfa' },
        { key: 'maint', header: 'Maintenance', fmt: 'fcfa' },
        { key: 'other', header: 'Autres', fmt: 'fcfa' },
        { key: 'total', header: 'Total', fmt: 'fcfa' },
      ],
      rows: months.map(([k, l]) => ({ mois: monthLabel(k), ...split(l), total: sum(l) })),
      chart: { type: 'stacked', data: months.map(([k, l]) => ({ mois: monthLabel(k), ...split(l) })), x: 'mois', series: [{ key: 'fuel', name: 'Carburant', color: C.fuel }, { key: 'maint', name: 'Maintenance', color: C.maint }, { key: 'other', name: 'Autres', color: C.other }] },
    },
    {
      id: 'sites',
      title: groupBy === 'site' ? `Dépenses par ${siteWord}` : 'Dépenses par service',
      desc: 'Rattachement selon le site ou le service actuel de chaque actif.',
      cols: [
        { key: 'k', header: groupBy === 'site' ? (siteWord === 'brigade' ? 'Brigade' : 'Site') : 'Service', fmt: 'text' },
        { key: 'assets', header: 'Actifs', fmt: 'num' },
        { key: 'fuel', header: 'Carburant', fmt: 'fcfa' },
        { key: 'maint', header: 'Maintenance', fmt: 'fcfa' },
        { key: 'other', header: 'Autres', fmt: 'fcfa' },
        { key: 'total', header: 'Total', fmt: 'fcfa' },
      ],
      rows: bySite,
      chart: { type: 'stacked', data: bySite, x: 'k', series: [{ key: 'fuel', name: 'Carburant', color: C.fuel }, { key: 'maint', name: 'Maintenance', color: C.maint }, { key: 'other', name: 'Autres', color: C.other }] },
    },
    {
      id: 'maint-cat',
      title: 'Maintenance par catégorie d’actif',
      desc: 'Réparations, entretien, pneumatiques, batteries et pièces, rapportés au nombre d’actifs.',
      cols: [
        { key: 'cat', header: 'Catégorie d’actif', fmt: 'text' },
        { key: 'n', header: 'Actifs', fmt: 'num' },
        { key: 'maint', header: 'Maintenance', fmt: 'fcfa' },
        { key: 'avg', header: 'Moyenne par actif', fmt: 'fcfa' },
      ],
      rows: maintByAssetCat,
      chart: { type: 'bar', data: maintByAssetCat, x: 'cat', series: [{ key: 'avg', name: 'Moyenne par actif', color: C.maint }] },
    },
    {
      id: 'carburant',
      title: 'Consommation de carburant',
      desc: 'Volumes et montants par catégorie d’actif ; évolution mensuelle des litres.',
      cols: [
        { key: 'cat', header: 'Catégorie d’actif', fmt: 'text' },
        { key: 'fills', header: 'Pleins', fmt: 'num' },
        { key: 'liters', header: 'Litres', fmt: 'num' },
        { key: 'amount', header: 'Montant', fmt: 'fcfa' },
        { key: 'price', header: 'Prix moyen / L', fmt: 'fcfa' },
      ],
      rows: fuelByCat,
      chart: { type: 'line', data: fuelMonths, x: 'mois', series: [{ key: 'litres', name: 'Litres', color: C.fuel }], unit: 'L' },
    },
    {
      id: 'immobilises',
      title: 'Véhicules et équipements immobilisés',
      desc: 'Actifs indisponibles (immobilisés ou en maintenance), durée et cause.',
      cols: [
        { key: 'id', header: 'Actif', fmt: 'text' },
        { key: 'label', header: 'Modèle', fmt: 'text' },
        { key: 'statut', header: 'Statut', fmt: 'text' },
        { key: 'since', header: 'Depuis le', fmt: 'text' },
        { key: 'days', header: 'Jours', fmt: 'num' },
        { key: 'cause', header: 'Cause', fmt: 'text' },
        { key: 'cost', header: 'Coût prévu', fmt: 'fcfa' },
      ],
      rows: immob,
      link,
      chart: { type: 'hbar', data: immob, x: 'id', series: [{ key: 'days', name: 'Jours d’indisponibilité', color: '#d4615a' }], unit: 'jours' },
    },
    {
      id: 'preventif',
      title: 'Maintenance préventive réalisée ou en retard',
      desc: 'Opérations réalisées sur la période, planifiées et en retard, par catégorie d’actif.',
      cols: [
        { key: 'cat', header: 'Catégorie d’actif', fmt: 'text' },
        { key: 'done', header: 'Réalisées', fmt: 'num' },
        { key: 'planned', header: 'Planifiées à jour', fmt: 'num' },
        { key: 'late', header: 'En retard', fmt: 'num' },
        { key: 'rate', header: 'Taux à jour', fmt: 'pct' },
      ],
      rows: prev,
      chart: { type: 'stacked', data: prev, x: 'cat', series: [{ key: 'done', name: 'Réalisées', color: '#16a34a' }, { key: 'planned', name: 'Planifiées', color: C.fuel }, { key: 'late', name: 'En retard', color: '#dc2626' }], unit: 'opérations' },
    },
    {
      id: 'repetees',
      title: 'Réparations répétées',
      desc: 'Actifs avec au moins deux ordres ou quatre factures de réparation sur 12 mois glissants.',
      cols: [
        { key: 'id', header: 'Actif', fmt: 'text' },
        { key: 'label', header: 'Modèle', fmt: 'text' },
        { key: 'ors', header: 'Ordres', fmt: 'num' },
        { key: 'invoices', header: 'Factures de réparation', fmt: 'num' },
        { key: 'amount', header: 'Montant', fmt: 'fcfa' },
        { key: 'last', header: 'Dernier ordre', fmt: 'text' },
      ],
      rows: repeated,
      link,
    },
    {
      id: 'garages',
      title: 'Comparaison des garages',
      desc: 'Interventions, montants payés sur la période, délais, notes et écarts moyens facture / devis.',
      cols: [
        { key: 'name', header: 'Garage', fmt: 'text' },
        { key: 'count', header: 'Ordres', fmt: 'num' },
        { key: 'billed', header: 'Montant (période)', fmt: 'fcfa' },
        { key: 'delay', header: 'Délai moyen (j)', fmt: 'num' },
        { key: 'rating', header: 'Note / 5', fmt: 'dec' },
        { key: 'gap', header: 'Écart moyen', fmt: 'pct' },
        { key: 'agree', header: 'Agréé', fmt: 'text' },
      ],
      rows: garages,
      chart: { type: 'bar', data: garages, x: 'name', series: [{ key: 'billed', name: 'Montant', color: C.maint }] },
    },
    {
      id: 'cout-km',
      title: 'Coût par kilomètre',
      desc: 'Toutes dépenses de la période divisées par la distance relevée aux compteurs.',
      cols: [
        { key: 'id', header: 'Véhicule', fmt: 'text' },
        { key: 'label', header: 'Modèle', fmt: 'text' },
        { key: 'cat', header: 'Catégorie', fmt: 'text' },
        { key: 'usage', header: 'Distance (km)', fmt: 'num' },
        { key: 'total', header: 'Dépenses', fmt: 'fcfa' },
        { key: 'unit', header: 'Coût / km', fmt: 'fcfa' },
      ],
      rows: perKm,
      link,
      chart: { type: 'bar', data: avgBy(perKm), x: 'cat', series: [{ key: 'value', name: 'Coût moyen / km', color: C.fuel }] },
    },
    {
      id: 'cout-heure',
      title: 'Coût par heure moteur',
      desc: 'Engins et groupes électrogènes : dépenses de la période rapportées aux heures relevées.',
      cols: [
        { key: 'id', header: 'Équipement', fmt: 'text' },
        { key: 'label', header: 'Modèle', fmt: 'text' },
        { key: 'cat', header: 'Catégorie', fmt: 'text' },
        { key: 'usage', header: 'Heures', fmt: 'num' },
        { key: 'total', header: 'Dépenses', fmt: 'fcfa' },
        { key: 'unit', header: 'Coût / heure', fmt: 'fcfa' },
      ],
      rows: perHour,
      link,
      chart: { type: 'bar', data: avgBy(perHour), x: 'cat', series: [{ key: 'value', name: 'Coût moyen / heure', color: C.maint }] },
    },
  ]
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
  const [period, setPeriod] = useState<Period>('annee')
  const [scope, setScope] = useState('')
  const [groupBy, setGroupBy] = useState<'site' | 'service'>('site')
  const [current, setCurrent] = useState('cout-actif')

  const ok = useMemo(() => (a?: Asset) => !!a && (!scope || (scope === 'vehicule' || scope === 'equipement' ? a.kind === scope : a.category === scope)), [scope])
  const reports = useMemo(() => buildReports(state, period, ok, groupBy), [state, period, ok, groupBy])
  const insights = useMemo(() => buildInsights(state), [state])
  const r = reports.find((x) => x.id === current) ?? reports[0]
  const cats = [...new Set(state.assets.map((a) => a.category))].sort((a, b) => a.localeCompare(b, 'fr'))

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
        title="Rapports et analyses"
        description="Douze rapports calculés en direct sur les données de la démonstration, exportables en CSV."
        actions={
          <>
            <Select value={period} onChange={(e) => setPeriod(e.target.value as Period)} className="w-40">
              {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
                <option key={p} value={p}>
                  {PERIOD_LABEL[p]}
                </option>
              ))}
            </Select>
            <Select value={scope} onChange={(e) => setScope(e.target.value)} className="w-48">
              <option value="">Tous les actifs</option>
              <option value="vehicule">Véhicules</option>
              <option value="equipement">Équipements et engins</option>
              <optgroup label="Catégorie">
                {cats.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </optgroup>
            </Select>
          </>
        }
      />

      <Card className="mb-4">
        <CardHeader title={<span className="flex items-center gap-2"><Lightbulb className="size-4 text-amber-500" /> Points d’attention</span>} subtitle="Calculés par des règles simples (moyennes, seuils, comparaisons de dates) sur les données fictives — il ne s’agit pas d’une intelligence artificielle." />
        <ul className="grid grid-cols-1 gap-px bg-line md:grid-cols-2">
          {insights.map((i) => (
            <li key={i.id} className="bg-white">
              <Link to={i.to ?? '#'} className="flex h-full gap-3 px-4 py-3 hover:bg-slate-50">
                <span className={clsx('mt-0.5 grid size-7 shrink-0 place-items-center rounded-md', toneBg[i.tone], toneText[i.tone])}>
                  <Lightbulb className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-slate-800">{i.text}</span>
                  <span className="mt-0.5 block text-xs text-slate-400">Base de calcul : {i.basis}</span>
                </span>
                <ArrowRight className="mt-1 size-4 shrink-0 text-slate-300" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
        <div className="lg:hidden">
          <Select value={r.id} onChange={(e) => setCurrent(e.target.value)}>
            {reports.map((x, i) => (
              <option key={x.id} value={x.id}>
                {i + 1}. {x.title}
              </option>
            ))}
          </Select>
        </div>
        <Card className="hidden self-start lg:block">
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
          <CardHeader
            title={r.title}
            subtitle={`${r.desc} · ${PERIOD_LABEL[period]}`}
            action={
              <div className="flex items-center gap-2">
                {r.id === 'sites' && (
                  <Select value={groupBy} onChange={(e) => setGroupBy(e.target.value as 'site' | 'service')} className="h-8 w-32 text-xs">
                    <option value="site">{state.settings.profile === 'C' ? 'Par brigade' : 'Par site'}</option>
                    <option value="service">Par service</option>
                  </Select>
                )}
                <ExportButton label="CSV" filename={`rapport-${r.id}`} headers={r.cols.map((c) => c.header)} rows={() => r.rows.map((row) => r.cols.map((c) => row[c.key]))} />
              </div>
            }
          />
          {r.chart && r.rows.length > 0 && (
            <div className="border-b border-line p-3">
              <ReportChart c={r.chart} />
            </div>
          )}
          <DataTable key={r.id + period + scope} rows={r.rows} columns={columns} rowKey={(row) => String(row[r.cols[0].key])} pageSize={10} emptyText="Aucune donnée pour cette période ou cette catégorie." />
          <div className="flex items-center gap-2 border-t border-line px-4 py-2.5 text-xs text-slate-500">
            <Info className="size-3.5 shrink-0" /> Dépenses rejetées exclues. Les compteurs (km, heures) proviennent des relevés saisis lors des pleins et des entretiens.
          </div>
        </Card>
      </div>
    </>
  )
}
