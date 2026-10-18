import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarRange, Car, Palmtree, Plus, UserCheck, Users } from 'lucide-react'
import type { Assignment, Driver } from '../data/types'
import { useStore } from '../store/store'
import { Badge, Button, Card, CardHeader, DL, Drawer, Kpi, PageHeader, Select, Tabs } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import { AssetLink, ExportButton, SearchInput } from '../components/common'
import { AssignForm } from '../components/forms'
import { fmtDate, num } from '../lib/format'
import { MODE_LABEL, assetMap } from '../lib/selectors'

const DRIVER_STATUS = { actif: ['Actif', 'green'], en_mission: ['En mission', 'indigo'], conge: ['En congé', 'gray'] } as const

export default function Drivers() {
  const { state } = useStore()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState<'conducteurs' | 'affectations'>('conducteurs')
  const [q, setQ] = useState('')
  const [service, setService] = useState('')
  const [mode, setMode] = useState('')
  const [assigning, setAssigning] = useState<{ driverId?: string } | null>(null)
  const am = useMemo(() => assetMap(state), [state])
  const selected = state.drivers.find((d) => d.id === params.get('id'))

  const lastMission = useMemo(() => {
    const m = new Map<string, string>()
    state.missions.forEach((x) => {
      if (x.driverId && x.status !== 'refusee' && x.start <= new Date().toISOString() && (!m.has(x.driverId) || m.get(x.driverId)! < x.start)) m.set(x.driverId, x.start)
    })
    return m
  }, [state.missions])

  const drivers = useMemo(() => {
    const t = q.trim().toLowerCase()
    return state.drivers.filter((d) => (!service || d.service === service) && (!t || [d.id, d.name, d.role, d.phone, d.assetId].some((v) => v?.toLowerCase().includes(t))))
  }, [state.drivers, q, service])

  const assignments = useMemo(() => {
    const t = q.trim().toLowerCase()
    return state.assignments.filter((a) => (!mode || a.mode === mode) && (!service || a.service === service) && (!t || [a.assetId, a.site, a.reason, state.drivers.find((d) => d.id === a.driverId)?.name].some((v) => v?.toLowerCase().includes(t))))
  }, [state.assignments, state.drivers, q, mode, service])

  const active = state.assignments.filter((a) => !a.end || a.end > new Date().toISOString())
  const driverName = (id?: string) => state.drivers.find((d) => d.id === id)?.name ?? '—'

  return (
    <>
      <PageHeader
        title="Conducteurs et affectations"
        description="Qui utilise quel actif, pour quel service, sur quel site — affectations individuelles, partagées, pool ou chantier."
        actions={
          <>
            <ExportButton
              filename={tab === 'conducteurs' ? 'conducteurs' : 'affectations'}
              headers={tab === 'conducteurs' ? ['ID', 'Nom (fictif)', 'Fonction', 'Service', 'Téléphone (fictif)', 'Statut', 'Véhicule habituel', 'Dernière mission'] : ['ID', 'Actif', 'Mode', 'Conducteur', 'Service', 'Site', 'Début', 'Fin', 'Motif']}
              rows={() =>
                tab === 'conducteurs'
                  ? drivers.map((d) => [d.id, d.name, d.role, d.service, d.phone, DRIVER_STATUS[d.status][0], d.assetId ?? '', fmtDate(lastMission.get(d.id))])
                  : assignments.map((a) => [a.id, a.assetId, MODE_LABEL[a.mode], driverName(a.driverId), a.service, a.site, fmtDate(a.start), a.end ? fmtDate(a.end) : '', a.reason])
              }
            />
            <Button variant="primary" icon={Plus} onClick={() => setAssigning({})}>
              Nouvelle affectation
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Users} label="Conducteurs et opérateurs" value={num(state.drivers.length)} />
        <Kpi icon={UserCheck} tone="green" label="Avec véhicule habituel" value={num(state.drivers.filter((d) => d.assetId).length)} />
        <Kpi icon={CalendarRange} tone="indigo" label="En mission" value={num(state.drivers.filter((d) => d.status === 'en_mission').length)} />
        <Kpi icon={Palmtree} tone="gray" label="En congé" value={num(state.drivers.filter((d) => d.status === 'conge').length)} />
      </div>

      <div className="mt-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'conducteurs', label: 'Conducteurs', count: state.drivers.length },
            { id: 'affectations', label: 'Affectations', count: active.length },
          ]}
        />
      </div>

      <Card className="mt-4">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder={tab === 'conducteurs' ? 'Nom, fonction, téléphone…' : 'Actif, site, conducteur…'} />
          <Select value={service} onChange={(e) => setService(e.target.value)} className="sm:w-56">
            <option value="">Tous les services</option>
            {[...new Set(state.drivers.map((d) => d.service))].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          {tab === 'affectations' && (
            <Select value={mode} onChange={(e) => setMode(e.target.value)} className="sm:w-56">
              <option value="">Tous les modes</option>
              {(Object.keys(MODE_LABEL) as Assignment['mode'][]).map((m) => (
                <option key={m} value={m}>
                  {MODE_LABEL[m]}
                </option>
              ))}
            </Select>
          )}
        </FilterBar>
        {tab === 'conducteurs' ? (
          <DataTable
            rows={drivers}
            rowKey={(d) => d.id}
            onRowClick={(d) => setParams({ id: d.id })}
            initialSort={{ key: 'id', dir: 'asc' }}
            columns={[
              { key: 'id', header: 'ID', sort: (d) => d.id, render: (d) => <span className="font-medium text-slate-900">{d.id}</span> },
              { key: 'name', header: 'Nom', sort: (d) => d.name, render: (d) => d.name },
              { key: 'role', header: 'Fonction', sort: (d) => d.role, render: (d) => d.role },
              { key: 'service', header: 'Service', sort: (d) => d.service, hideOnMobile: true, render: (d) => d.service },
              { key: 'phone', header: 'Téléphone', hideOnMobile: true, render: (d) => <span className="font-mono text-xs">{d.phone}</span> },
              { key: 'st', header: 'Statut', sort: (d) => d.status, render: (d) => <Badge tone={DRIVER_STATUS[d.status][1]}>{DRIVER_STATUS[d.status][0]}</Badge> },
              { key: 'asset', header: 'Véhicule habituel', sort: (d) => d.assetId ?? '', render: (d) => (d.assetId ? <AssetLink asset={am.get(d.assetId)} id={d.assetId} /> : <span className="text-slate-400">—</span>) },
              { key: 'last', header: 'Dernière mission', sort: (d) => lastMission.get(d.id) ?? '', render: (d) => fmtDate(lastMission.get(d.id)) },
            ]}
            mobileCard={(d) => (
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-900">{d.name}</span>
                  <Badge tone={DRIVER_STATUS[d.status][1]}>{DRIVER_STATUS[d.status][0]}</Badge>
                </div>
                <div className="text-xs text-slate-500">
                  {d.role} · {d.service} {d.assetId && `· ${d.assetId}`}
                </div>
              </div>
            )}
          />
        ) : (
          <DataTable
            rows={assignments}
            rowKey={(a) => a.id}
            initialSort={{ key: 'start', dir: 'desc' }}
            columns={[
              { key: 'id', header: 'Réf.', sort: (a) => a.id, render: (a) => a.id },
              { key: 'asset', header: 'Actif', sort: (a) => a.assetId, render: (a) => <AssetLink asset={am.get(a.assetId)} id={a.assetId} /> },
              { key: 'mode', header: 'Mode', sort: (a) => a.mode, render: (a) => MODE_LABEL[a.mode] },
              { key: 'driver', header: 'Conducteur', render: (a) => (a.driverId ? <button className="text-brand-600 hover:underline" onClick={() => setParams({ id: a.driverId! })}>{driverName(a.driverId)}</button> : '—') },
              { key: 'site', header: 'Site / service', hideOnMobile: true, render: (a) => `${a.site} · ${a.service}` },
              { key: 'start', header: 'Début', sort: (a) => a.start, render: (a) => fmtDate(a.start) },
              { key: 'end', header: 'Fin', sort: (a) => a.end ?? '9999', render: (a) => (a.end && a.end <= new Date().toISOString() ? fmtDate(a.end) : <Badge tone="green">{a.end ? `Jusqu’au ${fmtDate(a.end)}` : 'En cours'}</Badge>) },
              { key: 'reason', header: 'Motif', hideOnMobile: true, render: (a) => a.reason },
            ]}
          />
        )}
      </Card>

      {selected && <DriverDrawer d={selected} onClose={() => setParams({}, { replace: true })} onAssign={() => setAssigning({ driverId: selected.id })} />}
      {assigning && <AssignForm open onClose={() => setAssigning(null)} driverId={assigning.driverId} />}
    </>
  )
}

function DriverDrawer({ d, onClose, onAssign }: { d: Driver; onClose: () => void; onAssign: () => void }) {
  const { state } = useStore()
  const am = assetMap(state)
  const assignments = state.assignments.filter((a) => a.driverId === d.id).sort((a, b) => b.start.localeCompare(a.start))
  const missions = state.missions.filter((m) => m.driverId === d.id).sort((a, b) => b.start.localeCompare(a.start))
  const asset = am.get(d.assetId ?? '')
  return (
    <Drawer open onClose={onClose} title={d.name} subtitle={`${d.id} · ${d.role}`} actions={<Button variant="primary" icon={Car} onClick={onAssign}>Affecter un véhicule</Button>}>
      <DL
        items={[
          ['Fonction', d.role],
          ['Service', d.service],
          ['Téléphone (fictif)', d.phone],
          ['Statut', <Badge tone={DRIVER_STATUS[d.status][1]}>{DRIVER_STATUS[d.status][0]}</Badge>],
          ['Véhicule habituel', asset ? <AssetLink asset={asset} /> : '—'],
          ['Missions', missions.length],
        ]}
      />
      <Card className="mt-5">
        <CardHeader title="Affectations" subtitle={`${assignments.length} enregistrée(s)`} />
        <ul className="divide-y divide-line">
          {assignments.length ? (
            assignments.map((a) => (
              <li key={a.id} className="px-4 py-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <Link to={`/${am.get(a.assetId)?.kind === 'equipement' ? 'equipements' : 'parc'}/${a.assetId}`} className="font-medium text-slate-800 hover:underline">
                    {a.assetId} — {am.get(a.assetId)?.brand} {am.get(a.assetId)?.model}
                  </Link>
                  {!a.end ? <Badge tone="green">En cours</Badge> : <span className="text-xs text-slate-500">jusqu’au {fmtDate(a.end)}</span>}
                </div>
                <div className="text-xs text-slate-500">
                  {MODE_LABEL[a.mode]} · {a.site} · depuis le {fmtDate(a.start)}
                </div>
              </li>
            ))
          ) : (
            <li className="px-4 py-4 text-sm text-slate-500">Aucune affectation.</li>
          )}
        </ul>
      </Card>
      <Card className="mt-4">
        <CardHeader title="Missions" />
        <ul className="divide-y divide-line">
          {missions.length ? (
            missions.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
                <span>
                  <span className="font-medium text-slate-800">{m.id}</span> · {m.destination}
                  <span className="block text-xs text-slate-500">
                    {fmtDate(m.start)} → {fmtDate(m.end)} · {m.assetId ?? 'actif à affecter'}
                  </span>
                </span>
                <Link to="/missions" className="text-xs text-brand-600 hover:underline">
                  Voir
                </Link>
              </li>
            ))
          ) : (
            <li className="px-4 py-4 text-sm text-slate-500">Aucune mission.</li>
          )}
        </ul>
      </Card>
    </Drawer>
  )
}
