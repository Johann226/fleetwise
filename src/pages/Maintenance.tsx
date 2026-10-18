import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle, CalendarClock, CalendarPlus, CheckCircle2, Clock } from 'lucide-react'
import type { Asset, MaintenanceTask } from '../data/types'
import { useStore } from '../store/store'
import { Button, Card, Kpi, Modal, PageHeader, Select, Tabs } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import type { Column } from '../components/DataTable'
import { AssetLink, ExportButton, MaintBadge, SearchInput } from '../components/common'
import { MaintenanceDoneModal, PlanMaintenanceModal } from '../components/forms'
import { fcfa, fmtDate, num } from '../lib/format'
import { vehicleRights, visibleVehicles } from '../lib/access'
import { MAINT_LABEL, maintStatus, orgName } from '../lib/selectors'
import type { MaintStatus } from '../lib/selectors'

type View = 'retard' | 'proche' | 'a_venir' | 'realise'

export default function Maintenance() {
  const { state } = useStore()
  const sess = state.session!
  const [params, setParams] = useSearchParams()
  const view = (params.get('vue') as View) || 'retard'
  const [q, setQ] = useState('')
  const [org, setOrg] = useState('')
  const [done, setDone] = useState<MaintenanceTask>()
  const [pick, setPick] = useState(false)
  const [planFor, setPlanFor] = useState<Asset>()
  const [vid, setVid] = useState('')
  const vehicles = useMemo(() => new Map(visibleVehicles(state, sess).filter((v) => v.status !== 'sorti').map((v) => [v.id, v])), [state, sess])
  const tasks = useMemo(() => state.maintenance.filter((t) => vehicles.has(t.assetId)).map((t) => ({ t, v: vehicles.get(t.assetId)!, st: maintStatus(t, vehicles.get(t.assetId)) as MaintStatus })), [state.maintenance, vehicles])
  const count = (s: MaintStatus) => tasks.filter((x) => x.st === s).length
  const rows = tasks
    .filter((x) => x.st === view && (!org || (x.v.holderOrgId ?? x.v.ownerOrgId) === org) && (!q.trim() || [x.v.id, x.v.plate, x.t.type].some((y) => y.toLowerCase().includes(q.trim().toLowerCase()))))
    .sort((a, b) => (view === 'realise' ? (b.t.doneDate ?? '').localeCompare(a.t.doneDate ?? '') : (a.t.dueDate ?? '9').localeCompare(b.t.dueDate ?? '9')))
  const plannable = [...vehicles.values()].filter((v) => vehicleRights(state, sess, v).manageOps)

  const columns: Column<(typeof rows)[number]>[] = [
    { key: 'v', header: 'Véhicule', sort: (x) => x.v.id, render: (x) => <AssetLink asset={x.v} /> },
    { key: 'o', header: 'Exploité par', hideOnMobile: true, render: (x) => orgName(state, x.v.holderOrgId ?? x.v.ownerOrgId) },
    { key: 't', header: 'Intervention', sort: (x) => x.t.type, render: (x) => x.t.type },
    { key: 'd', header: view === 'realise' ? 'Réalisé le' : 'Échéance (date)', sort: (x) => (view === 'realise' ? x.t.doneDate : x.t.dueDate) ?? '', render: (x) => fmtDate(view === 'realise' ? x.t.doneDate : x.t.dueDate) },
    { key: 'k', header: view === 'realise' ? 'À' : 'Échéance (km)', align: 'right', render: (x) => (view === 'realise' ? `${num(x.t.doneKm ?? 0)} km` : x.t.dueKm ? `${num(x.t.dueKm)} km` : '—') },
    { key: 'cur', header: 'Kilométrage actuel', align: 'right', hideOnMobile: true, render: (x) => `${num(x.v.mileage)} km` },
    { key: 'c', header: 'Coût', align: 'right', render: (x) => fcfa(x.t.cost) },
    { key: 's', header: 'Statut', render: (x) => <MaintBadge status={x.st} /> },
    { key: 'a', header: '', render: (x) => x.st !== 'realise' && vehicleRights(state, sess, x.v).manageOps && <Button size="sm" onClick={(e) => (e.stopPropagation(), setDone(x.t))}>Marquer réalisé</Button> },
  ]

  return (
    <>
      <PageHeader
        title="Maintenance préventive"
        description="Échéances par date et par kilométrage. Un entretien réalisé met à jour l’historique et calcule la prochaine échéance seulement si le véhicule a un plan d’entretien."
        actions={
          <>
            <ExportButton filename="maintenance" headers={['Véhicule', 'Immatriculation', 'Organisation', 'Intervention', 'Échéance', 'Échéance km', 'Statut', 'Réalisé le', 'Km', 'Coût (FCFA)']} rows={() => tasks.map((x) => [x.v.id, x.v.plate, orgName(state, x.v.holderOrgId ?? x.v.ownerOrgId), x.t.type, fmtDate(x.t.dueDate), x.t.dueKm ?? '', MAINT_LABEL[x.st], fmtDate(x.t.doneDate), x.t.doneKm ?? '', x.t.cost])} />
            {plannable.length > 0 && (
              <Button variant="primary" icon={CalendarPlus} onClick={() => setPick(true)}>
                Planifier
              </Button>
            )}
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={AlertTriangle} tone="red" label="En retard" value={num(count('retard'))} onClick={() => setParams({ vue: 'retard' })} />
        <Kpi icon={Clock} tone="orange" label="Proches (30 j ou 1 000 km)" value={num(count('proche'))} onClick={() => setParams({ vue: 'proche' })} />
        <Kpi icon={CalendarClock} tone="green" label="À venir" value={num(count('a_venir'))} onClick={() => setParams({ vue: 'a_venir' })} />
        <Kpi icon={CheckCircle2} label="Réalisés" value={num(count('realise'))} onClick={() => setParams({ vue: 'realise' })} />
      </div>
      <Card className="mt-4">
        <div className="px-3 pt-2">
          <Tabs<View> tabs={(['retard', 'proche', 'a_venir', 'realise'] as View[]).map((id) => ({ id, label: MAINT_LABEL[id], count: count(id) }))} value={view} onChange={(v) => setParams({ vue: v }, { replace: true })} />
        </div>
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Véhicule, intervention…" />
          {sess.role === 'centrale' && (
            <Select value={org} onChange={(e) => setOrg(e.target.value)} className="sm:w-48">
              <option value="">Toutes organisations</option>
              {state.organizations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.short}
                </option>
              ))}
            </Select>
          )}
          <span className="tnum text-xs text-slate-500 sm:ml-auto">{rows.length} échéance(s)</span>
        </FilterBar>
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(x) => x.t.id}
          emptyText="Aucune échéance dans cette catégorie."
          mobileCard={(x) => (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-800">
                  {x.v.id} · {x.t.type}
                </span>
                <MaintBadge status={x.st} />
              </div>
              <div className="text-xs text-slate-500">
                {fmtDate(x.t.dueDate)}
                {x.t.dueKm ? ` ou ${num(x.t.dueKm)} km` : ''} · actuel {num(x.v.mileage)} km
              </div>
              {x.st !== 'realise' && vehicleRights(state, sess, x.v).manageOps && (
                <Button size="sm" onClick={() => setDone(x.t)}>
                  Marquer réalisé
                </Button>
              )}
            </div>
          )}
        />
      </Card>
      {done && <MaintenanceDoneModal open onClose={() => setDone(undefined)} taskId={done.id} vehicle={vehicles.get(done.assetId)!} defaultCost={done.cost} />}
      <Modal
        open={pick}
        onClose={() => setPick(false)}
        title="Planifier un entretien"
        footer={
          <Button
            variant="primary"
            disabled={!vid}
            onClick={() => {
              setPick(false)
              setPlanFor(vehicles.get(vid))
            }}
          >
            Continuer
          </Button>
        }
      >
        <Select value={vid} onChange={(e) => setVid(e.target.value)}>
          <option value="">Choisir un véhicule…</option>
          {plannable.map((v) => (
            <option key={v.id} value={v.id}>
              {v.id} — {v.brand} {v.model} ({v.plate})
            </option>
          ))}
        </Select>
      </Modal>
      {planFor && <PlanMaintenanceModal open onClose={() => setPlanFor(undefined)} vehicle={planFor} />}
    </>
  )
}
