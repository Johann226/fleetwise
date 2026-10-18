import { useMemo, useState } from 'react'
import { Gauge, Route, Users } from 'lucide-react'
import type { Trip } from '../data/types'
import { useStore } from '../store/store'
import { Badge, Card, Kpi, PageHeader, Select } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import type { Column } from '../components/DataTable'
import { AssetLink, ExportButton, SearchInput } from '../components/common'
import { fmtDateTime, num } from '../lib/format'
import { visibleTrips } from '../lib/access'
import { orgName, userName } from '../lib/selectors'

export default function Trips() {
  const { state } = useStore()
  const sess = state.session!
  const [q, setQ] = useState('')
  const [st, setSt] = useState('')
  const all = useMemo(() => visibleTrips(state, sess).slice().sort((a, b) => b.start.localeCompare(a.start)), [state, sess])
  const rows = all.filter((t) => (!st || t.status === st) && (!q.trim() || [t.id, t.vehicleId, t.destination, t.reason, userName(state, t.driverId)].some((x) => x.toLowerCase().includes(q.trim().toLowerCase()))))
  const done = all.filter((t) => t.kmEnd !== undefined)
  const km = done.reduce((s, t) => s + (t.kmEnd! - t.kmStart), 0)
  const columns: Column<Trip>[] = [
    { key: 'id', header: 'N°', sort: (t) => t.id, render: (t) => <span className="font-medium text-slate-800">{t.id}</span> },
    { key: 'v', header: 'Véhicule', sort: (t) => t.vehicleId, render: (t) => <AssetLink asset={state.assets.find((v) => v.id === t.vehicleId)} /> },
    { key: 'd', header: 'Chauffeur', sort: (t) => userName(state, t.driverId), render: (t) => <span>{userName(state, t.driverId)}<span className="block text-xs text-slate-400">{orgName(state, t.orgId)}</span></span> },
    { key: 's', header: 'Départ', sort: (t) => t.start, render: (t) => fmtDateTime(t.start) },
    { key: 'e', header: 'Retour', hideOnMobile: true, sort: (t) => t.end ?? '', render: (t) => fmtDateTime(t.end) },
    { key: 'dest', header: 'Destination et motif', render: (t) => <span className="block max-w-64 truncate">{t.destination}<span className="block truncate text-xs text-slate-400">{t.reason}</span></span> },
    { key: 'p', header: 'Passagers', align: 'right', render: (t) => t.passengers },
    { key: 'km', header: 'Distance', align: 'right', sort: (t) => (t.kmEnd ?? t.kmStart) - t.kmStart, render: (t) => (t.kmEnd !== undefined ? `${num(t.kmEnd - t.kmStart)} km` : `départ ${num(t.kmStart)} km`) },
    { key: 'st', header: 'Statut', render: (t) => (t.status === 'en_cours' ? <Badge tone="indigo">En cours</Badge> : <Badge tone="gray">Terminé</Badge>) },
  ]
  return (
    <>
      <PageHeader
        title="Missions et déplacements"
        description="Déplacements déclarés par les chauffeurs depuis leur espace mobile : inspection avant départ, kilométrage de départ et de retour, motif et nombre de passagers."
        actions={<ExportButton filename="deplacements" headers={['N°', 'Véhicule', 'Chauffeur', 'Organisation', 'Départ', 'Retour', 'Destination', 'Motif', 'Passagers', 'Km départ', 'Km retour', 'Distance', 'Observations']} rows={() => rows.map((t) => [t.id, t.vehicleId, userName(state, t.driverId), orgName(state, t.orgId), fmtDateTime(t.start), fmtDateTime(t.end), t.destination, t.reason, t.passengers, t.kmStart, t.kmEnd ?? '', t.kmEnd !== undefined ? t.kmEnd - t.kmStart : '', t.observations ?? ''])} />}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Route} tone="indigo" label="En cours" value={num(all.filter((t) => t.status === 'en_cours').length)} onClick={() => setSt('en_cours')} />
        <Kpi icon={Route} label="Terminés" value={num(done.length)} onClick={() => setSt('terminee')} />
        <Kpi icon={Gauge} tone="blue" label="Distance parcourue" value={`${num(km)} km`} />
        <Kpi icon={Users} tone="green" label="Passagers transportés" value={num(all.reduce((s, t) => s + t.passengers, 0))} />
      </div>
      <Card className="mt-4">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Véhicule, chauffeur, destination…" />
          <Select value={st} onChange={(e) => setSt(e.target.value)} className="sm:w-44">
            <option value="">Tous</option>
            <option value="en_cours">En cours</option>
            <option value="terminee">Terminés</option>
          </Select>
          <span className="tnum text-xs text-slate-500 sm:ml-auto">{rows.length} déplacement(s)</span>
        </FilterBar>
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(t) => t.id}
          emptyText="Aucun déplacement dans votre périmètre."
          mobileCard={(t) => (
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-800">
                  {t.id} · {t.vehicleId}
                </span>
                {t.status === 'en_cours' ? <Badge tone="indigo">En cours</Badge> : <Badge tone="gray">Terminé</Badge>}
              </div>
              <div className="truncate text-sm text-slate-600">{t.destination}</div>
              <div className="text-xs text-slate-500">
                {userName(state, t.driverId)} · {fmtDateTime(t.start)} · {t.kmEnd !== undefined ? `${num(t.kmEnd - t.kmStart)} km` : 'en cours'}
              </div>
            </div>
          )}
        />
      </Card>
    </>
  )
}
