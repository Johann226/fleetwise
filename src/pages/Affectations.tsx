import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeftRight, CheckCircle2, Clock, CornerDownLeft, Plus } from 'lucide-react'
import type { Affectation, AffectationStatus } from '../data/types'
import { useStore } from '../store/store'
import { Button, Card, CardHeader, Kpi, Modal, PageHeader, Select } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import type { Column } from '../components/DataTable'
import { AffBadge, AssetLink, ExportButton, SearchInput, Steps } from '../components/common'
import { AffectationActions } from '../components/affectation'
import { AffectationForm } from '../components/forms'
import { fcfa, fmtDate, num } from '../lib/format'
import { vehicleRights, visibleAffectations, visibleVehicles } from '../lib/access'
import { AFF_LABEL, orgName, userName } from '../lib/selectors'

const FLOW = ['Proposée', 'Acceptée', 'Remise (état des lieux)', 'Active', 'Restitution', 'Clôturée'] as const
const stepOf = (s: AffectationStatus) => ({ proposee: 0, refusee: 1, annulee: 0, acceptee: 1, active: 3, restitution: 4, cloturee: 6 })[s]

export default function Affectations() {
  const { state } = useStore()
  const nav = useNavigate()
  const sess = state.session!
  const role = sess.role
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [pick, setPick] = useState(false)
  const [vehicleId, setVehicleId] = useState('')
  const [proposeFor, setProposeFor] = useState<string>()
  const all = useMemo(() => visibleAffectations(state, sess).slice().sort((a, b) => b.proposedAt.localeCompare(a.proposedAt)), [state, sess])
  const candidates = role === 'proprietaire' ? visibleVehicles(state, sess).filter((v) => vehicleRights(state, sess, v).proposeAffectation) : []
  const rows = all.filter((a) => (!status || a.status === status) && (!q.trim() || [a.id, a.vehicleId, orgName(state, a.beneficiaryOrgId), orgName(state, a.ownerOrgId), state.assets.find((v) => v.id === a.vehicleId)?.plate].some((x) => x?.toLowerCase().includes(q.trim().toLowerCase()))))
  const todo = all.filter((a) => (role === 'beneficiaire' ? a.status === 'proposee' || a.status === 'acceptee' || a.status === 'restitution' : role === 'proprietaire' ? a.status === 'restitution' : false))
  const n = (s: AffectationStatus) => all.filter((a) => a.status === s).length

  const columns: Column<Affectation>[] = [
    { key: 'id', header: 'N°', sort: (a) => a.id, render: (a) => <span className="font-medium text-slate-800">{a.id}</span> },
    { key: 'v', header: 'Véhicule', sort: (a) => a.vehicleId, render: (a) => <AssetLink asset={state.assets.find((v) => v.id === a.vehicleId)} /> },
    { key: 'o', header: 'Propriétaire → bénéficiaire', sort: (a) => orgName(state, a.beneficiaryOrgId), render: (a) => `${orgName(state, a.ownerOrgId)} → ${orgName(state, a.beneficiaryOrgId)}` },
    { key: 'p', header: 'Période', sort: (a) => a.start, render: (a) => `${fmtDate(a.start)} → ${a.end ? fmtDate(a.end) : '…'}` },
    { key: 'd', header: 'Délégation devis', align: 'right', hideOnMobile: true, sort: (a) => a.delegationMax, render: (a) => fcfa(a.delegationMax) },
    { key: 'm', header: 'Responsable local', hideOnMobile: true, render: (a) => userName(state, a.localManagerId) },
    { key: 's', header: 'Statut', sort: (a) => a.status, render: (a) => <AffBadge status={a.status} /> },
    { key: 'act', header: '', render: (a) => <AffectationActions aff={a} /> },
  ]

  return (
    <>
      <PageHeader
        title={role === 'beneficiaire' ? 'Affectations et restitutions' : 'Organisations et affectations'}
        description="Circuit : proposition → acceptation ou refus motivé → état des lieux de remise → affectation active → restitution → état des lieux de retour → clôture. La propriété ne change jamais."
        actions={
          <>
            <ExportButton filename="affectations" headers={['N°', 'Véhicule', 'Propriétaire', 'Bénéficiaire', 'Début', 'Fin', 'Statut', 'Délégation (FCFA)', 'Motif décision', 'Motif restitution']} rows={() => rows.map((a) => [a.id, a.vehicleId, orgName(state, a.ownerOrgId), orgName(state, a.beneficiaryOrgId), fmtDate(a.start), fmtDate(a.end), AFF_LABEL[a.status], a.delegationMax, a.decisionReason ?? '', a.restitutionReason ?? ''])} />
            {role === 'proprietaire' && (
              <Button variant="primary" icon={Plus} onClick={() => setPick(true)}>
                Proposer une affectation
              </Button>
            )}
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Clock} tone="orange" label="En attente d’acceptation" value={num(n('proposee'))} onClick={() => setStatus('proposee')} />
        <Kpi icon={ArrowLeftRight} tone="indigo" label="Acceptées, remise à faire" value={num(n('acceptee'))} onClick={() => setStatus('acceptee')} />
        <Kpi icon={CheckCircle2} tone="green" label="Actives" value={num(n('active'))} onClick={() => setStatus('active')} />
        <Kpi icon={CornerDownLeft} tone="blue" label="Restitutions en cours" value={num(n('restitution'))} onClick={() => setStatus('restitution')} />
      </div>

      {todo.length > 0 && (
        <Card className="mt-4">
          <CardHeader title="À traiter" subtitle="Étapes qui attendent une action de votre organisation" />
          <ul className="divide-y divide-line">
            {todo.map((a) => {
              const v = state.assets.find((x) => x.id === a.vehicleId)
              return (
                <li key={a.id} className="space-y-3 px-4 py-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button onClick={() => nav(`/parc/${a.vehicleId}`)} className="font-medium text-slate-800 hover:text-brand-600 hover:underline">
                          {a.vehicleId} · {v?.brand} {v?.model} · {v?.plate}
                        </button>
                        <AffBadge status={a.status} />
                      </div>
                      <div className="text-xs text-slate-500">
                        {orgName(state, a.ownerOrgId)} → {orgName(state, a.beneficiaryOrgId)} · du {fmtDate(a.start)} {a.end ? `au ${fmtDate(a.end)}` : ''} · délégation {fcfa(a.delegationMax)} · {a.conditions}
                      </div>
                    </div>
                    <AffectationActions aff={a} size="md" />
                  </div>
                  <Steps steps={FLOW} current={stepOf(a.status)} />
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      <Card className="mt-4">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="N°, véhicule, organisation…" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-60">
            <option value="">Tous les statuts</option>
            {(Object.keys(AFF_LABEL) as AffectationStatus[]).map((s) => (
              <option key={s} value={s}>
                {AFF_LABEL[s]} ({n(s)})
              </option>
            ))}
          </Select>
          <span className="tnum text-xs text-slate-500 sm:ml-auto">{rows.length} affectation(s)</span>
        </FilterBar>
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(a) => a.id}
          onRowClick={(a) => nav(`/parc/${a.vehicleId}`)}
          emptyText="Aucune affectation dans votre périmètre."
          mobileCard={(a) => (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-800">
                  {a.id} · {a.vehicleId}
                </span>
                <AffBadge status={a.status} />
              </div>
              <div className="text-xs text-slate-500">
                {orgName(state, a.ownerOrgId)} → {orgName(state, a.beneficiaryOrgId)} · {fmtDate(a.start)} → {a.end ? fmtDate(a.end) : '…'}
              </div>
              <AffectationActions aff={a} />
            </div>
          )}
        />
      </Card>

      <Modal
        open={pick}
        onClose={() => setPick(false)}
        title="Choisir le véhicule à affecter"
        subtitle="Véhicules de votre organisation sans affectation ni proposition en cours"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPick(false)}>
              Annuler
            </Button>
            <Button
              variant="primary"
              disabled={!vehicleId}
              onClick={() => {
                setPick(false)
                setProposeFor(vehicleId)
              }}
            >
              Continuer
            </Button>
          </>
        }
      >
        <Select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
          <option value="">Sélectionner…</option>
          {candidates.map((v) => (
            <option key={v.id} value={v.id} disabled={v.status === 'immobilise' || v.status === 'maintenance'}>
              {v.id} — {v.brand} {v.model} ({v.plate}){v.status === 'immobilise' ? ' — immobilisé' : v.status === 'maintenance' ? ' — en maintenance' : ''}
            </option>
          ))}
        </Select>
      </Modal>
      {proposeFor && <AffectationForm open onClose={() => setProposeFor(undefined)} vehicle={state.assets.find((v) => v.id === proposeFor)!} />}
    </>
  )
}
