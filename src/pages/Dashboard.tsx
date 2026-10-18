import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowRight, Ban, Car, CheckCircle2, ClipboardCheck, Construction, FileText, Fuel, Receipt, Wallet, Wrench } from 'lucide-react'
import { clsx } from 'clsx'
import { useStore } from '../store/store'
import { Card, CardHeader, Kpi, PageHeader, toneBg, toneText } from '../components/ui'
import { C, ChartBox, FcfaTooltip, PALETTE, STATUS_COLOR, axisFcfa } from '../components/charts'
import { MONTHS, fcfa, fmtDateTime, num } from '../lib/format'
import { PERIOD_LABEL, STATUS_LABEL, assetLabel, assetMap, buildAlerts, inPeriod, isMaintenanceCat, monthStart, monthlySeries, sum, ytd } from '../lib/selectors'
import type { Period } from '../lib/selectors'

const ACT_ICON = { maintenance: ClipboardCheck, repair: Wrench, assignment: Car, expense: Receipt, inspection: FileText, service: CheckCircle2 }

export default function Dashboard() {
  const { state, profile } = useStore()
  const nav = useNavigate()
  const [period, setPeriod] = useState<Period>('annee')

  const d = useMemo(() => {
    const vehicles = state.assets.filter((a) => a.kind === 'vehicule')
    const equipments = state.assets.filter((a) => a.kind === 'equipement')
    const y = ytd(state)
    const month = state.expenses.filter((e) => e.date >= monthStart() && e.status !== 'rejete')
    const p = inPeriod(state, period)
    const am = assetMap(state)
    const byCat = new Map<string, number>()
    p.forEach((e) => {
      const c = am.get(e.assetId)?.category ?? 'Autre'
      byCat.set(c, (byCat.get(c) ?? 0) + e.amount)
    })
    const byAsset = new Map<string, number>()
    p.forEach((e) => byAsset.set(e.assetId, (byAsset.get(e.assetId) ?? 0) + e.amount))
    const statusCounts = (['disponible', 'affecte', 'mission', 'maintenance', 'immobilise'] as const).map((s) => ({ s, name: STATUS_LABEL[s], value: state.assets.filter((a) => a.status === s).length }))
    return {
      vehicles: vehicles.length,
      equipments: equipments.length,
      available: state.assets.filter((a) => a.status === 'disponible').length,
      operational: state.assets.filter((a) => ['disponible', 'affecte', 'mission'].includes(a.status)).length,
      maintenance: state.assets.filter((a) => a.status === 'maintenance').length,
      immobilized: state.assets.filter((a) => a.status === 'immobilise').length,
      month: sum(month),
      maintYtd: sum(y.filter((e) => isMaintenanceCat(e.category))),
      fuelYtd: sum(y.filter((e) => e.category === 'Carburant')),
      periodTotal: sum(p),
      series: monthlySeries(state).map((r) => ({ ...r, mois: MONTHS[r.m] })),
      statusCounts,
      byCat: [...byCat.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 7),
      bySite: [...new Set(state.assets.map((a) => a.site))].map((site) => {
        const list = state.assets.filter((a) => a.site === site)
        const row: Record<string, string | number> = { site, total: list.length, dispo: Math.round((list.filter((a) => ['disponible', 'affecte', 'mission'].includes(a.status)).length / Math.max(1, list.length)) * 100) }
        ;(['disponible', 'affecte', 'mission', 'maintenance', 'immobilise'] as const).forEach((st) => (row[st] = list.filter((a) => a.status === st).length))
        return row
      }),
      top5: [...byAsset.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, value]) => ({ id, value, a: am.get(id) })),
    }
  }, [state, period])

  const alerts = useMemo(() => buildAlerts(state).filter((a) => a.id !== 'stk'), [state])

  return (
    <>
      <PageHeader
        title={state.settings.orgName}
        description="Vue d’ensemble de votre parc et de vos dépenses"
        actions={
          <div className="flex rounded-md border border-line bg-white p-0.5 shadow-sm">
            {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
              <button key={p} onClick={() => setPeriod(p)} className={clsx('rounded px-2.5 py-1.5 text-xs font-medium', period === p ? 'bg-ink-900 text-white' : 'text-slate-600 hover:bg-slate-50')}>
                {PERIOD_LABEL[p]}
              </button>
            ))}
          </div>
        }
      />

      <div className="-mt-2 mb-4 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <span>Priorités du profil :</span>
        {profile.highlights.map((h) => (
          <span key={h} className="rounded-full bg-white px-2 py-0.5 text-slate-600 ring-1 ring-line">
            {h}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Car} label="Véhicules" value={num(d.vehicles)} hint={`${profile.orgType}`} onClick={() => nav('/parc')} />
        <Kpi icon={Construction} label="Engins et équipements" value={num(d.equipments)} hint="Engins, groupes, compresseurs…" onClick={() => nav('/equipements')} />
        <Kpi icon={CheckCircle2} tone="green" label="Actifs disponibles" value={num(d.available)} hint={`${d.operational} opérationnels au total`} onClick={() => nav('/parc?statut=disponible')} />
        <Kpi icon={Wrench} tone="orange" label="En maintenance" value={num(d.maintenance)} hint={`${d.immobilized} immobilisés`} onClick={() => nav('/parc?statut=maintenance')} />
        <Kpi icon={Ban} tone="red" label="Actifs immobilisés" value={num(d.immobilized)} hint="Pannes et sinistres" onClick={() => nav('/parc?statut=immobilise')} />
        <Kpi icon={Wallet} tone="indigo" label="Dépenses du mois" value={fcfa(d.month)} hint={`${PERIOD_LABEL[period]} : ${fcfa(d.periodTotal)}`} onClick={() => nav('/depenses')} />
        <Kpi icon={Wrench} label="Maintenance cumulée (année)" value={fcfa(d.maintYtd)} hint="Réparations, entretien, pneus…" onClick={() => nav('/rapports')} />
        <Kpi icon={Fuel} label="Carburant cumulé (année)" value={fcfa(d.fuelYtd)} hint="Véhicules et équipements" onClick={() => nav('/depenses?categorie=Carburant')} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Actions à traiter" subtitle="Éléments nécessitant une décision ou une intervention" action={<span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">{alerts.length}</span>} />
          <ul className="divide-y divide-line">
            {alerts.map((a) => (
              <li key={a.id}>
                <Link to={a.to} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                  <span className={clsx('grid size-8 shrink-0 place-items-center rounded-md', toneBg[a.tone], toneText[a.tone])}>
                    <AlertTriangle className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-800">{a.label}</span>
                    <span className="block truncate text-xs text-slate-500">{a.detail}</span>
                  </span>
                  <ArrowRight className="size-4 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Activité récente" subtitle="Dernières opérations enregistrées" />
          <ul className="max-h-[340px] divide-y divide-line overflow-y-auto">
            {state.activity.slice(0, 10).map((a) => {
              const Icon = ACT_ICON[a.kind]
              const body = (
                <>
                  <Icon className="mt-0.5 size-4 shrink-0 text-slate-400" />
                  <span className="min-w-0">
                    <span className="block text-sm text-slate-700">{a.label}</span>
                    <span className="block text-xs text-slate-400">{fmtDateTime(a.date)}</span>
                  </span>
                </>
              )
              return (
                <li key={a.id}>
                  {a.link ? (
                    <Link to={a.link} className="flex gap-3 px-4 py-2.5 hover:bg-slate-50">
                      {body}
                    </Link>
                  ) : (
                    <div className="flex gap-3 px-4 py-2.5">{body}</div>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Évolution mensuelle des dépenses de maintenance" subtitle="Année en cours, en FCFA" />
          <div className="p-3">
            <ChartBox>
              <LineChart data={d.series} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#eef2f6" vertical={false} />
                <XAxis dataKey="mois" tickLine={false} axisLine={false} />
                <YAxis tickFormatter={axisFcfa} tickLine={false} axisLine={false} width={48} />
                <Tooltip content={<FcfaTooltip />} />
                <Line type="monotone" dataKey="maintenance" name="Maintenance" stroke={C.maint} strokeWidth={2.2} dot={{ r: 3 }} />
              </LineChart>
            </ChartBox>
          </div>
        </Card>
        <Card>
          <CardHeader title="Carburant et maintenance" subtitle="Comparaison mensuelle, en FCFA" />
          <div className="p-3">
            <ChartBox>
              <BarChart data={d.series} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#eef2f6" vertical={false} />
                <XAxis dataKey="mois" tickLine={false} axisLine={false} />
                <YAxis tickFormatter={axisFcfa} tickLine={false} axisLine={false} width={48} />
                <Tooltip content={<FcfaTooltip />} cursor={{ fill: '#f1f5f9' }} />
                <Legend iconType="circle" iconSize={8} />
                <Bar dataKey="carburant" name="Carburant" fill={C.fuel} radius={[3, 3, 0, 0]} />
                <Bar dataKey="maintenance" name="Maintenance" fill={C.maint} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ChartBox>
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader title={`Disponibilité des actifs par ${state.settings.profile === 'C' ? 'brigade' : 'site'}`} subtitle="Véhicules et équipements, statut actuel — cliquez sur une barre pour ouvrir la liste" />
        <div className="grid grid-cols-1 gap-4 p-3 lg:grid-cols-[1fr_260px]">
          <ChartBox height={Math.max(200, d.bySite.length * 44 + 40)}>
            <BarChart data={d.bySite} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }} onClick={(e) => { const site = (e as unknown as { activeLabel?: string })?.activeLabel; if (site) nav(`/parc?site=${encodeURIComponent(site)}`) }} className="cursor-pointer">
              <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="site" width={170} tickLine={false} axisLine={false} />
              <Tooltip content={<FcfaTooltip unit="actifs" />} cursor={{ fill: '#f1f5f9' }} />
              <Legend iconType="circle" iconSize={8} />
              {(['disponible', 'affecte', 'mission', 'maintenance', 'immobilise'] as const).map((st, i, arr) => (
                <Bar key={st} dataKey={st} name={STATUS_LABEL[st]} stackId="s" fill={STATUS_COLOR[st]} radius={i === arr.length - 1 ? [0, 3, 3, 0] : 0} />
              ))}
            </BarChart>
          </ChartBox>
          <ul className="divide-y divide-line self-start rounded-md border border-line">
            {[...d.bySite].sort((a, b) => Number(a.dispo) - Number(b.dispo)).map((r) => (
              <li key={String(r.site)} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                <span className="min-w-0 truncate text-slate-700">{r.site}</span>
                <span className={clsx('tnum shrink-0 font-semibold', Number(r.dispo) < 75 ? 'text-amber-600' : 'text-emerald-600')}>{r.dispo} %</span>
              </li>
            ))}
            <li className="px-3 py-2 text-[11px] text-slate-500">Taux d’actifs opérationnels (disponibles, affectés ou en mission)</li>
          </ul>
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Actifs par statut" subtitle={`${state.assets.length} actifs suivis`} />
          <div className="p-3">
            <ChartBox height={240}>
              <PieChart>
                <Pie data={d.statusCounts} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2} onClick={(x) => nav(`/parc?statut=${(x as unknown as { s: string }).s}`)} className="cursor-pointer">
                  {d.statusCounts.map((s) => (
                    <Cell key={s.s} fill={STATUS_COLOR[s.s]} />
                  ))}
                </Pie>
                <Tooltip content={<FcfaTooltip unit="actifs" />} />
                <Legend iconType="circle" iconSize={8} layout="vertical" align="right" verticalAlign="middle" />
              </PieChart>
            </ChartBox>
          </div>
        </Card>
        <Card>
          <CardHeader title="Dépenses par catégorie d’actif" subtitle={PERIOD_LABEL[period]} />
          <div className="p-3">
            <ChartBox height={240}>
              <BarChart data={d.byCat} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                <XAxis type="number" tickFormatter={axisFcfa} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} />
                <Tooltip content={<FcfaTooltip />} cursor={{ fill: '#f1f5f9' }} />
                <Bar dataKey="value" name="Dépenses" radius={[0, 3, 3, 0]}>
                  {d.byCat.map((_, i) => (
                    <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ChartBox>
          </div>
        </Card>
        <Card>
          <CardHeader title="Top 5 des actifs les plus coûteux" subtitle={PERIOD_LABEL[period]} />
          <ul className="divide-y divide-line">
            {d.top5.map((t, i) => (
              <li key={t.id}>
                <Link to={`/${t.a?.kind === 'equipement' ? 'equipements' : 'parc'}/${t.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                  <span className="tnum w-4 text-xs font-semibold text-slate-400">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-800">{t.id}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {assetLabel(t.a)} · {t.a?.category}
                    </span>
                  </span>
                  <span className="tnum text-sm font-semibold text-slate-900">{fcfa(t.value)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}
