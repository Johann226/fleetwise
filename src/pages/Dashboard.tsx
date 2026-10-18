import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowLeftRight, ArrowRight, Ban, Car, CheckCircle2, ClipboardList, FileWarning, Route, ShieldAlert, Timer, UserX, Wallet, Wrench } from 'lucide-react'
import { clsx } from 'clsx'
import { useStore } from '../store/store'
import { Card, CardHeader, Kpi, PageHeader, toneBg, toneText } from '../components/ui'
import { AssetLink, AssetStatusBadge } from '../components/common'
import { C, ChartBox, FcfaTooltip, STATUS_COLOR, axisFcfa } from '../components/charts'
import { MONTHS, daysBetween, fcfa, fmtDate, fmtDateTime, num, todayIso } from '../lib/format'
import { ROLE_META, canApproveQuote, visibleAffectations, visibleAudit, visibleExpenses, visibleIncidents, visibleRepairs, visibleTrips, visibleVehicles } from '../lib/access'
import { PERIOD_LABEL, STATUS_LABEL, assetMap, buildAlerts, longImmobilised, monthlySeries, orgFull, orgName, periodStart, repairOverrun, sum, vehicleMaint } from '../lib/selectors'
import type { Period } from '../lib/selectors'
import type { Asset } from '../data/types'

const STATUSES = ['disponible', 'affecte', 'mission', 'maintenance', 'immobilise'] as const

export default function Dashboard() {
  const { state } = useStore()
  const nav = useNavigate()
  const [period, setPeriod] = useState<Period>('annee')
  const sess = state.session!
  const role = sess.role

  const d = useMemo(() => {
    const vehicles = visibleVehicles(state, sess).filter((v) => v.status !== 'sorti')
    const repairs = visibleRepairs(state, sess)
    const affs = visibleAffectations(state, sess)
    const expenses = visibleExpenses(state, sess).filter((e) => e.status !== 'rejete')
    const start = periodStart(period)
    const inPeriod = expenses.filter((e) => e.date >= start)
    const byVehicle = new Map<string, number>()
    inPeriod.forEach((e) => byVehicle.set(e.assetId, (byVehicle.get(e.assetId) ?? 0) + e.amount))
    const am = assetMap(state)
    const count = (st: Asset['status']) => vehicles.filter((v) => v.status === st).length
    return {
      vehicles,
      repairs,
      affs,
      count,
      lent: vehicles.filter((v) => v.holderOrgId && v.holderOrgId !== v.ownerOrgId),
      pendingAff: affs.filter((a) => a.status === 'proposee'),
      toHandover: affs.filter((a) => a.status === 'acceptee'),
      lateMaint: vehicles.filter((v) => vehicleMaint(v) === 'retard'),
      quotes: repairs.filter((r) => r.status === 'validation'),
      myQuotes: repairs.filter((r) => r.status === 'validation' && canApproveQuote(state, sess, r)),
      gaps: repairs.filter((r) => repairOverrun(r) > 0 && r.status === 'reception'),
      openRepairs: repairs.filter((r) => !['cloture', 'refuse', 'annule'].includes(r.status)),
      serious: visibleIncidents(state, sess).filter((i) => i.severity === 'grave' && i.status !== 'clos'),
      openIncidents: visibleIncidents(state, sess).filter((i) => i.status !== 'clos'),
      trips: visibleTrips(state, sess).filter((t) => t.status === 'en_cours'),
      noDriver: vehicles.filter((v) => !v.authorizedDriverIds.length),
      longImmo: vehicles.filter((v) => longImmobilised(v)).sort((a, b) => a.statusSince.localeCompare(b.statusSince)),
      total: sum(inPeriod),
      series: monthlySeries(expenses).map((r) => ({ ...r, mois: MONTHS[r.m] })),
      top: [...byVehicle.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, value]) => ({ id, value, a: am.get(id) })),
      byOrg: state.organizations
        .filter((o) => state.assets.some((v) => v.ownerOrgId === o.id))
        .map((o) => {
          const own = state.assets.filter((v) => v.ownerOrgId === o.id && v.status !== 'sorti')
          const row: Record<string, string | number> = { org: o.short, name: o.name, total: own.length, lent: own.filter((v) => v.holderOrgId).length, received: state.assets.filter((v) => v.holderOrgId === o.id).length, cost: sum(expenses.filter((e) => e.orgId === o.id && e.date >= start)) }
          STATUSES.forEach((st) => (row[st] = own.filter((v) => v.status === st).length))
          return row
        }),
    }
  }, [state, sess, period])

  const alerts = useMemo(() => buildAlerts(state, sess), [state, sess])
  const activity = useMemo(() => visibleAudit(state, sess).filter((e) => e.action.indexOf('profil de démonstration') < 0 && e.action.indexOf('Changement de contexte') < 0).slice(-10).reverse(), [state, sess])

  const title = role === 'centrale' ? 'Pilotage du parc automobile' : role === 'proprietaire' ? `Véhicules de ${orgName(state, sess.orgId)}` : `Véhicules mis à disposition de ${orgName(state, sess.orgId)}`
  const desc = role === 'centrale' ? 'Vue consolidée de toutes les organisations — direction centrale du parc' : `${orgFull(state, sess.orgId)} · ${ROLE_META[role].label}`

  return (
    <>
      <PageHeader
        title={title}
        description={desc}
        actions={
          role !== 'beneficiaire' && (
            <div className="flex flex-wrap rounded-md border border-line bg-white p-0.5 shadow-sm">
              {(['30', '90', 'annee'] as Period[]).map((p) => (
                <button key={p} onClick={() => setPeriod(p)} className={clsx('rounded px-2.5 py-1.5 text-xs font-medium', period === p ? 'bg-ink-900 text-white' : 'text-slate-600 hover:bg-slate-50')}>
                  {PERIOD_LABEL[p]}
                </button>
              ))}
            </div>
          )
        }
      />

      {role === 'centrale' && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-6">
          <Kpi icon={Car} label="Véhicules suivis" value={num(d.vehicles.length)} hint={`${state.organizations.length - 1} organisations`} onClick={() => nav('/parc')} />
          <Kpi icon={CheckCircle2} tone="green" label="Disponibles" value={num(d.count('disponible'))} onClick={() => nav('/parc?statut=disponible')} />
          <Kpi icon={ArrowLeftRight} tone="blue" label="Affectés à une autre organisation" value={num(d.lent.length)} onClick={() => nav('/affectations')} />
          <Kpi icon={Route} tone="indigo" label="En mission" value={num(d.count('mission'))} onClick={() => nav('/deplacements')} />
          <Kpi icon={Wrench} tone="orange" label="En maintenance" value={num(d.count('maintenance'))} onClick={() => nav('/parc?statut=maintenance')} />
          <Kpi icon={Ban} tone="red" label="Immobilisés" value={num(d.count('immobilise'))} hint={`${d.longImmo.length} depuis plus de 30 j`} onClick={() => nav('/parc?statut=immobilise')} />
          <Kpi icon={ArrowLeftRight} tone="orange" label="Affectations en attente d’acceptation" value={num(d.pendingAff.length)} onClick={() => nav('/affectations')} />
          <Kpi icon={ClipboardList} tone="orange" label="Entretiens en retard" value={num(d.lateMaint.length)} onClick={() => nav('/maintenance?vue=retard')} />
          <Kpi icon={FileWarning} tone="orange" label="Devis en attente" value={num(d.quotes.length)} onClick={() => nav('/reparations?statut=validation')} />
          <Kpi icon={AlertTriangle} tone="red" label="Écarts facture / devis" value={num(d.gaps.length)} hint={d.gaps.length ? fcfa(d.gaps.reduce((t, r) => t + repairOverrun(r), 0)) : 'Aucun'} onClick={() => nav('/reparations?statut=reception')} />
          <Kpi icon={ShieldAlert} tone="red" label="Incidents graves ouverts" value={num(d.serious.length)} onClick={() => nav('/incidents')} />
          <Kpi icon={Wallet} tone="indigo" label="Dépenses" value={fcfa(d.total)} hint={PERIOD_LABEL[period]} onClick={() => nav('/depenses')} />
        </div>
      )}
      {role === 'proprietaire' && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi icon={Car} label="Véhicules de l’organisation" value={num(d.vehicles.length)} hint={`${d.count('disponible')} disponibles`} onClick={() => nav('/parc')} />
          <Kpi icon={ArrowLeftRight} tone="blue" label="Mis à disposition d’autres organisations" value={num(d.lent.length)} hint={`${d.pendingAff.length} proposition(s) en attente`} onClick={() => nav('/affectations')} />
          <Kpi icon={FileWarning} tone="orange" label="Devis à approuver" value={num(d.myQuotes.length)} hint={d.gaps.length ? `${d.gaps.length} dépassement(s) à valider` : 'Aucun dépassement'} onClick={() => nav('/reparations?statut=validation')} />
          <Kpi icon={Ban} tone="red" label="Immobilisés" value={num(d.count('immobilise'))} hint={`${d.count('maintenance')} en maintenance`} onClick={() => nav('/parc?statut=immobilise')} />
          <Kpi icon={ClipboardList} tone="orange" label="Entretiens en retard" value={num(d.lateMaint.length)} onClick={() => nav('/maintenance?vue=retard')} />
          <Kpi icon={Wrench} tone="indigo" label="Réparations ouvertes" value={num(d.openRepairs.length)} onClick={() => nav('/reparations')} />
          <Kpi icon={ShieldAlert} tone="red" label="Incidents ouverts" value={num(d.openIncidents.length)} onClick={() => nav('/incidents')} />
          <Kpi icon={Wallet} tone="indigo" label="Dépenses de l’organisation" value={fcfa(d.total)} hint={PERIOD_LABEL[period]} onClick={() => nav('/depenses')} />
        </div>
      )}
      {role === 'beneficiaire' && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi icon={Car} label="Véhicules reçus" value={num(d.vehicles.length)} hint={`${d.count('affecte')} en service`} onClick={() => nav('/parc')} />
          <Kpi icon={ArrowLeftRight} tone="orange" label="Affectations à traiter" value={num(d.pendingAff.length + d.toHandover.length)} hint={`${d.pendingAff.length} à accepter · ${d.toHandover.length} état(s) des lieux`} onClick={() => nav('/affectations')} />
          <Kpi icon={UserX} tone="blue" label="Sans chauffeur autorisé" value={num(d.noDriver.length)} onClick={() => nav('/conducteurs')} />
          <Kpi icon={Route} tone="indigo" label="Déplacements en cours" value={num(d.trips.length)} onClick={() => nav('/deplacements')} />
          <Kpi icon={ShieldAlert} tone="red" label="Incidents ouverts" value={num(d.openIncidents.length)} onClick={() => nav('/incidents')} />
          <Kpi icon={Wrench} tone="orange" label="Réparations en cours" value={num(d.openRepairs.length)} hint={`${d.repairs.filter((r) => r.status === 'soumis').length} panne(s) à confier`} onClick={() => nav('/reparations')} />
          <Kpi icon={FileWarning} tone="orange" label="Devis dans votre délégation" value={num(d.myQuotes.length)} hint={`${d.quotes.length - d.myQuotes.length} relevant du propriétaire`} onClick={() => nav('/reparations?statut=validation')} />
          <Kpi icon={Wallet} tone="indigo" label="Dépenses de l’organisation" value={fcfa(d.total)} hint="Année en cours" onClick={() => nav('/depenses')} />
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Actions à traiter" subtitle="Notifications de votre périmètre" action={<span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">{alerts.length}</span>} />
          {alerts.length ? (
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
                    <ArrowRight className="size-4 shrink-0 text-slate-400" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-sm text-slate-500">Rien à traiter pour le moment.</p>
          )}
        </Card>
        <Card>
          <CardHeader title="Activité récente" subtitle="Extrait du journal d’activité" action={<Link to="/journal" className="text-xs font-medium text-brand-600 hover:underline">Journal</Link>} />
          <ul className="max-h-[360px] divide-y divide-line overflow-y-auto">
            {activity.map((a) => (
              <li key={a.id} className="px-4 py-2.5">
                <div className="text-sm text-slate-700">
                  {a.vehicleId && <span className="font-medium">{a.vehicleId} · </span>}
                  {a.action}
                </div>
                <div className="text-xs text-slate-400">
                  {fmtDateTime(a.date)} · {a.userName}
                  {a.role !== 'systeme' && ` (${ROLE_META[a.role].short})`}
                </div>
              </li>
            ))}
            {!activity.length && <li className="px-4 py-6 text-sm text-slate-500">Aucune activité.</li>}
          </ul>
        </Card>
      </div>

      {role === 'centrale' && (
        <Card className="mt-4">
          <CardHeader title="Parc par organisation propriétaire" subtitle="Statut actuel, véhicules mis à disposition et dépenses de la période" />
          <div className="grid grid-cols-1 gap-4 p-3 xl:grid-cols-[1fr_520px]">
            <ChartBox height={Math.max(220, d.byOrg.length * 40 + 40)}>
              <BarChart data={d.byOrg} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="org" width={64} tickLine={false} axisLine={false} />
                <Tooltip content={<FcfaTooltip unit="véhicules" />} cursor={{ fill: '#f1f5f9' }} />
                <Legend iconType="circle" iconSize={8} />
                {STATUSES.map((st, i) => (
                  <Bar key={st} dataKey={st} name={STATUS_LABEL[st]} stackId="s" fill={STATUS_COLOR[st]} radius={i === STATUSES.length - 1 ? [0, 3, 3, 0] : 0} />
                ))}
              </BarChart>
            </ChartBox>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-slate-500">
                    <th className="py-2 pr-2 font-medium">Organisation</th>
                    <th className="px-2 py-2 text-right font-medium">Parc</th>
                    <th className="px-2 py-2 text-right font-medium">Prêtés</th>
                    <th className="px-2 py-2 text-right font-medium">Reçus</th>
                    <th className="py-2 pl-2 text-right font-medium">Dépenses</th>
                  </tr>
                </thead>
                <tbody>
                  {d.byOrg.map((r) => (
                    <tr key={String(r.org)} className="border-b border-line/70 last:border-0">
                      <td className="max-w-52 truncate py-2 pr-2 text-slate-700" title={String(r.name)}>
                        <span className="font-medium">{r.org}</span> <span className="text-xs text-slate-400">{r.name}</span>
                      </td>
                      <td className="tnum px-2 py-2 text-right">{r.total}</td>
                      <td className="tnum px-2 py-2 text-right">{r.lent}</td>
                      <td className="tnum px-2 py-2 text-right">{r.received}</td>
                      <td className="tnum py-2 pl-2 text-right whitespace-nowrap">{fcfa(Number(r.cost))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      )}

      {(role === 'proprietaire' || role === 'beneficiaire') && (
        <Card className="mt-4">
          <CardHeader title={role === 'proprietaire' ? 'Véhicules mis à disposition' : 'Véhicules reçus'} subtitle="Affectations en cours : la propriété ne change pas" action={<Link to="/affectations" className="text-xs font-medium text-brand-600 hover:underline">Toutes les affectations</Link>} />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-slate-50/70 text-left text-xs text-slate-500">
                  <th className="px-4 py-2 font-medium">Véhicule</th>
                  <th className="px-4 py-2 font-medium">{role === 'proprietaire' ? 'Bénéficiaire' : 'Propriétaire'}</th>
                  <th className="px-4 py-2 font-medium">Depuis</th>
                  <th className="px-4 py-2 font-medium">Chauffeurs autorisés</th>
                  <th className="px-4 py-2 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody>
                {(role === 'proprietaire' ? d.lent : d.vehicles).map((v) => {
                  const aff = state.affectations.find((a) => a.id === v.affectationId)
                  return (
                    <tr key={v.id} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-2.5">
                        <AssetLink asset={v} />
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{orgName(state, role === 'proprietaire' ? v.holderOrgId : v.ownerOrgId)}</td>
                      <td className="tnum px-4 py-2.5 text-slate-600">
                        {fmtDate(aff?.start)} <span className="text-xs text-slate-400">({daysBetween(aff?.start ?? todayIso(), todayIso())} j)</span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{v.authorizedDriverIds.length ? v.authorizedDriverIds.map((id) => state.users.find((u) => u.id === id)?.name).join(', ') : <span className="text-amber-600">Aucun</span>}</td>
                      <td className="px-4 py-2.5">
                        <AssetStatusBadge status={v.status} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!(role === 'proprietaire' ? d.lent : d.vehicles).length && <p className="px-4 py-6 text-sm text-slate-500">Aucun véhicule en affectation.</p>}
          </div>
        </Card>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Dépenses mensuelles" subtitle={role === 'centrale' ? 'Toutes organisations, année en cours (FCFA)' : 'Dépenses réglées par votre organisation, année en cours (FCFA)'} />
          <div className="p-3">
            <ChartBox>
              <BarChart data={d.series} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#eef2f6" vertical={false} />
                <XAxis dataKey="mois" tickLine={false} axisLine={false} />
                <YAxis tickFormatter={axisFcfa} tickLine={false} axisLine={false} width={48} />
                <Tooltip content={<FcfaTooltip />} cursor={{ fill: '#f1f5f9' }} />
                <Legend iconType="circle" iconSize={8} />
                <Bar dataKey="carburant" name="Carburant" stackId="a" fill={C.fuel} />
                <Bar dataKey="reparations" name="Réparations et entretien" stackId="a" fill={C.maint} />
                <Bar dataKey="autres" name="Autres" stackId="a" fill={C.other} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ChartBox>
          </div>
        </Card>
        <Card>
          {role === 'centrale' ? (
            <>
              <CardHeader title="Immobilisations longues" subtitle="Plus de 30 jours — à examiner (réparation ou réforme)" />
              <ul className="divide-y divide-line">
                {d.longImmo.slice(0, 7).map((v) => (
                  <li key={v.id}>
                    <Link to={`/parc/${v.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                      <Timer className="size-4 shrink-0 text-red-500" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-slate-800">
                          {v.id} · {v.brand} {v.model}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          {orgName(state, v.ownerOrgId)} · {v.statusReason ?? 'Immobilisé'}
                        </span>
                      </span>
                      <span className="tnum text-sm font-semibold text-red-600">{daysBetween(v.statusSince, todayIso())} j</span>
                    </Link>
                  </li>
                ))}
                {!d.longImmo.length && <li className="px-4 py-6 text-sm text-slate-500">Aucune immobilisation longue.</li>}
              </ul>
            </>
          ) : (
            <>
              <CardHeader title="Véhicules les plus coûteux" subtitle={PERIOD_LABEL[period]} />
              <ul className="divide-y divide-line">
                {d.top.map((t, i) => (
                  <li key={t.id}>
                    <Link to={`/parc/${t.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                      <span className="tnum w-4 text-xs font-semibold text-slate-400">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-slate-800">{t.id}</span>
                        <span className="block truncate text-xs text-slate-500">
                          {t.a?.brand} {t.a?.model} · {t.a?.plate}
                        </span>
                      </span>
                      <span className="tnum text-sm font-semibold text-slate-900">{fcfa(t.value)}</span>
                    </Link>
                  </li>
                ))}
                {!d.top.length && <li className="px-4 py-6 text-sm text-slate-500">Aucune dépense sur la période.</li>}
              </ul>
            </>
          )}
        </Card>
      </div>
    </>
  )
}
