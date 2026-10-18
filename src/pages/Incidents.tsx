import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, CircleDot, Plus, RotateCcw, ShieldAlert, Siren, Wrench } from 'lucide-react'
import type { Asset, Incident } from '../data/types'
import { useStore } from '../store/store'
import { useToast } from '../components/toast'
import { Badge, Button, Card, DL, Drawer, Kpi, Modal, PageHeader, Select, Timeline } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import { AssetLink, ExportButton, ReasonModal, RepairBadge, SearchInput } from '../components/common'
import { IncidentForm } from '../components/forms'
import { fmtDate, fmtDateTime, num } from '../lib/format'
import { vehicleRights, visibleIncidents, visibleVehicles } from '../lib/access'
import { SEVERITY, assetMap, orgName, userName } from '../lib/selectors'
import type { Tone } from '../lib/selectors'

const STATUS: Record<Incident['status'], [string, Tone]> = { ouvert: ['Ouvert', 'red'], en_traitement: ['En traitement', 'orange'], clos: ['Clos', 'green'] }

export default function Incidents() {
  const { state, setIncidentStatus } = useStore()
  const toast = useToast()
  const sess = state.session!
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [pick, setPick] = useState(false)
  const [vid, setVid] = useState('')
  const [declare, setDeclare] = useState<Asset>()
  const [closing, setClosing] = useState(false)
  const am = useMemo(() => assetMap(state), [state])
  const all = useMemo(() => visibleIncidents(state, sess).slice().sort((a, b) => b.date.localeCompare(a.date)), [state, sess])
  const selected = all.find((i) => i.id === params.get('id'))
  const rows = all.filter((i) => (!status || i.status === status) && (!q.trim() || [i.id, i.assetId, i.place, i.description, i.type].some((v) => v.toLowerCase().includes(q.trim().toLowerCase()))))
  const open = all.filter((i) => i.status !== 'clos')
  const operable = visibleVehicles(state, sess).filter((v) => v.status !== 'sorti' && vehicleRights(state, sess, v).manageOps)
  const canManage = (i: Incident) => {
    const v = am.get(i.assetId)
    return !!v && vehicleRights(state, sess, v).manageOps
  }

  return (
    <>
      <PageHeader
        title="Incidents"
        description="Pannes, accidents, dommages et défauts relevés à l’inspection. Une panne ou un accident crée une demande de réparation ; un incident grave immobilise le véhicule."
        actions={
          <>
            <ExportButton filename="incidents" headers={['Référence', 'Véhicule', 'Organisation', 'Date', 'Lieu', 'Type', 'Description', 'Gravité', 'Statut', 'Déclaré par', 'Dossier lié']} rows={() => rows.map((i) => [i.id, i.assetId, orgName(state, i.orgId), fmtDate(i.date), i.place, i.type, i.description, SEVERITY[i.severity][0], STATUS[i.status][0], userName(state, i.declaredBy), i.repairId ?? ''])} />
            {operable.length > 0 && (
              <Button variant="primary" icon={Plus} onClick={() => setPick(true)}>
                Déclarer un incident
              </Button>
            )}
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Siren} tone="red" label="Ouverts" value={num(all.filter((i) => i.status === 'ouvert').length)} onClick={() => setStatus('ouvert')} />
        <Kpi icon={Wrench} tone="orange" label="En traitement" value={num(all.filter((i) => i.status === 'en_traitement').length)} onClick={() => setStatus('en_traitement')} />
        <Kpi icon={ShieldAlert} tone="red" label="Graves non clos" value={num(open.filter((i) => i.severity === 'grave').length)} />
        <Kpi icon={CircleDot} tone="gray" label="Total" value={num(all.length)} onClick={() => setStatus('')} />
      </div>
      <Card className="mt-4">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Véhicule, lieu, description…" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-44">
            <option value="">Tous les statuts</option>
            <option value="ouvert">Ouverts</option>
            <option value="en_traitement">En traitement</option>
            <option value="clos">Clos</option>
          </Select>
          <span className="tnum text-xs text-slate-500 sm:ml-auto">{rows.length} incident(s)</span>
        </FilterBar>
        <DataTable
          rows={rows}
          rowKey={(i) => i.id}
          onRowClick={(i) => setParams({ id: i.id }, { replace: true })}
          emptyText="Aucun incident dans votre périmètre."
          columns={[
            { key: 'id', header: 'Référence', sort: (i) => i.id, render: (i) => <span className="font-medium text-slate-800">{i.id}</span> },
            { key: 'v', header: 'Véhicule', sort: (i) => i.assetId, render: (i) => <AssetLink asset={am.get(i.assetId)} /> },
            { key: 'd', header: 'Date', sort: (i) => i.date, render: (i) => fmtDate(i.date) },
            { key: 't', header: 'Type', sort: (i) => i.type, render: (i) => i.type },
            { key: 'desc', header: 'Description', render: (i) => <span className="block max-w-72 truncate">{i.description}</span> },
            { key: 'g', header: 'Gravité', sort: (i) => i.severity, render: (i) => <Badge tone={SEVERITY[i.severity][1]}>{SEVERITY[i.severity][0]}</Badge> },
            { key: 's', header: 'Statut', sort: (i) => i.status, render: (i) => <Badge tone={STATUS[i.status][1]}>{STATUS[i.status][0]}</Badge> },
            { key: 'r', header: 'Dossier', hideOnMobile: true, render: (i) => i.repairId ?? '—' },
          ]}
          mobileCard={(i) => (
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-800">
                  {i.id} · {i.assetId}
                </span>
                <Badge tone={STATUS[i.status][1]}>{STATUS[i.status][0]}</Badge>
              </div>
              <div className="truncate text-sm text-slate-600">
                {i.type} — {i.description}
              </div>
              <div className="text-xs text-slate-500">{fmtDate(i.date)}</div>
            </div>
          )}
        />
      </Card>

      {selected && (
        <Drawer
          open
          onClose={() => setParams({}, { replace: true })}
          title={`${selected.id} · ${selected.type}`}
          subtitle={`${selected.assetId} · ${fmtDateTime(selected.date)} · ${selected.place}`}
          actions={
            canManage(selected) && (
              <>
                {selected.status === 'ouvert' && (
                  <Button icon={Wrench} onClick={() => toast.result(setIncidentStatus(selected.id, 'en_traitement'))}>
                    Prendre en charge
                  </Button>
                )}
                {selected.status !== 'clos' && (
                  <Button variant="success" icon={CheckCircle2} onClick={() => setClosing(true)}>
                    Clore avec une résolution
                  </Button>
                )}
                {selected.status === 'clos' && (
                  <Button icon={RotateCcw} onClick={() => toast.result(setIncidentStatus(selected.id, 'ouvert'))}>
                    Rouvrir
                  </Button>
                )}
              </>
            )
          }
        >
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone={SEVERITY[selected.severity][1]}>{SEVERITY[selected.severity][0]}</Badge>
              <Badge tone={STATUS[selected.status][1]}>{STATUS[selected.status][0]}</Badge>
            </div>
            <p className="text-sm text-slate-700">{selected.description}</p>
            {selected.photo && <img src={selected.photo} alt="Photo jointe à la déclaration" className="max-h-56 rounded object-cover ring-1 ring-line" />}
            <DL items={[['Déclaré par', userName(state, selected.declaredBy)], ['Organisation', orgName(state, selected.orgId)], ['Déplacement', selected.tripId ?? '—'], ['Véhicule', <AssetLink key="v" asset={am.get(selected.assetId)} />]]} />
            {selected.repairId && (
              <div className="flex items-center gap-2 rounded-md border border-line px-3 py-2">
                <Link to={`/reparations/${selected.repairId}`} className="text-sm font-medium text-brand-600 hover:underline">
                  Dossier de réparation {selected.repairId}
                </Link>
                {state.repairs.find((r) => r.id === selected.repairId) && <RepairBadge status={state.repairs.find((r) => r.id === selected.repairId)!.status} />}
              </div>
            )}
            <Timeline items={[...selected.history].reverse().map((h) => ({ date: fmtDateTime(h.date), label: h.label, by: h.by }))} />
          </div>
        </Drawer>
      )}

      <Modal
        open={pick}
        onClose={() => setPick(false)}
        title="Déclarer un incident"
        footer={
          <Button
            variant="primary"
            disabled={!vid}
            onClick={() => {
              setPick(false)
              setDeclare(am.get(vid))
            }}
          >
            Continuer
          </Button>
        }
      >
        <Select value={vid} onChange={(e) => setVid(e.target.value)}>
          <option value="">Choisir un véhicule…</option>
          {operable.map((v) => (
            <option key={v.id} value={v.id}>
              {v.id} — {v.brand} {v.model} ({v.plate})
            </option>
          ))}
        </Select>
      </Modal>
      {declare && <IncidentForm open onClose={() => setDeclare(undefined)} vehicle={declare} />}
      {selected && (
        <ReasonModal
          open={closing}
          onClose={() => setClosing(false)}
          title={`Clore ${selected.id}`}
          intro="La clôture d’un incident est une décision tracée : décrivez comment il a été résolu. Un incident qui immobilise le véhicule se clôt par la remise en service documentée."
          label="Résolution"
          confirmLabel="Clore l’incident"
          onConfirm={(x) => {
            const r = setIncidentStatus(selected.id, 'clos', x)
            toast.result(r)
            return r.ok
          }}
        />
      )}
    </>
  )
}
