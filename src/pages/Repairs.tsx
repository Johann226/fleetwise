import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { RepairOrder, RepairStatus } from '../data/types'
import { useStore } from '../store/store'
import { Badge, Card, PageHeader, Select } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import type { Column } from '../components/DataTable'
import { AssetLink, ExportButton, RepairBadge, SearchInput } from '../components/common'
import { fcfa, fmtDate } from '../lib/format'
import { visibleRepairs } from '../lib/access'
import { REPAIR_LABEL, URGENCY, garageName, orgName, repairSupplements } from '../lib/selectors'

export default function Repairs() {
  const { state } = useStore()
  const nav = useNavigate()
  const sess = state.session!
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const status = params.get('statut') ?? ''
  const all = useMemo(() => visibleRepairs(state, sess).slice().sort((a, b) => b.date.localeCompare(a.date)), [state, sess])
  const rows = all.filter((r) => (!status || r.status === status) && (!q.trim() || [r.id, r.assetId, r.description, garageName(state, r.garageId), state.assets.find((v) => v.id === r.assetId)?.plate].some((x) => x?.toLowerCase().includes(q.trim().toLowerCase()))))
  const n = (s: RepairStatus) => all.filter((r) => r.status === s).length
  const garage = sess.role === 'garage'
  const columns: Column<RepairOrder>[] = [
    { key: 'id', header: 'N°', sort: (r) => r.id, render: (r) => <span className="font-medium text-slate-800">{r.id}</span> },
    { key: 'date', header: 'Date', sort: (r) => r.date, render: (r) => fmtDate(r.date) },
    { key: 'v', header: 'Véhicule', sort: (r) => r.assetId, render: (r) => <AssetLink asset={state.assets.find((v) => v.id === r.assetId)} /> },
    { key: 'desc', header: 'Description', render: (r) => <span className="block max-w-72 truncate">{r.description}</span> },
    ...(garage ? [] : [{ key: 'g', header: 'Garage', sort: (r: RepairOrder) => garageName(state, r.garageId), hideOnMobile: true, render: (r: RepairOrder) => (r.garageId ? garageName(state, r.garageId) : <span className="text-amber-600">À confier</span>) }]),
    { key: 'o', header: 'Organisation', hideOnMobile: true, render: (r) => orgName(state, r.orgId) },
    { key: 'u', header: 'Urgence', render: (r) => <Badge tone={URGENCY[r.urgency][1]}>{URGENCY[r.urgency][0]}</Badge> },
    { key: 'amt', header: 'Montant', align: 'right', sort: (r) => r.invoiced ?? r.quote ?? 0, render: (r) => <span>{r.invoiced ? fcfa(r.invoiced) : r.quote ? fcfa(r.quote) : '—'}{repairSupplements(r) > 0 && <span className="block text-xs text-slate-500">dont suppl. {fcfa(repairSupplements(r))}</span>}{r.supplements.some((x) => x.status === 'demande') && <span className="block text-xs font-medium text-amber-700">supplément à autoriser</span>}</span> },
    { key: 's', header: 'Statut', sort: (r) => r.status, render: (r) => <RepairBadge status={r.status} /> },
  ]
  return (
    <>
      <PageHeader
        title={garage ? 'Mes dossiers' : 'Ordres de réparation'}
        description={garage ? `Dossiers confiés à ${garageName(state, sess.garageId)}` : 'Circuit : panne signalée → garage autorisé → diagnostic → devis détaillé → décision du responsable → travaux → facture → réception. Le garage n’approuve jamais son propre devis.'}
        actions={<ExportButton filename="reparations" headers={['N°', 'Date', 'Véhicule', 'Description', 'Garage', 'Organisation', 'Statut', 'Devis (FCFA)', 'Approuvé (FCFA)', 'Facturé (FCFA)', 'Suppléments autorisés (FCFA)']} rows={() => rows.map((r) => [r.id, fmtDate(r.date), r.assetId, r.description, garageName(state, r.garageId), orgName(state, r.orgId), REPAIR_LABEL[r.status], r.quote ?? '', r.approved ?? '', r.invoiced ?? '', repairSupplements(r) || ''])} />}
      />
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(['', 'soumis', 'confie', 'diagnostic', 'devis_recu', 'validation', 'approuve', 'en_cours', 'reception', 'cloture', 'refuse', 'annule'] as const)
          .filter((s) => !s || n(s) > 0)
          .map((s) => (
            <button key={s} onClick={() => setParams(s ? { statut: s } : {}, { replace: true })} className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ${status === s ? 'bg-ink-900 text-white ring-ink-900' : 'bg-white text-slate-600 ring-line hover:bg-slate-50'}`}>
              {s ? REPAIR_LABEL[s] : 'Tous'} ({s ? n(s) : all.length})
            </button>
          ))}
      </div>
      <Card>
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="N°, véhicule, description…" />
          <Select value={status} onChange={(e) => setParams(e.target.value ? { statut: e.target.value } : {}, { replace: true })} className="sm:w-60">
            <option value="">Tous les statuts</option>
            {(Object.keys(REPAIR_LABEL) as RepairStatus[]).map((s) => (
              <option key={s} value={s}>
                {REPAIR_LABEL[s]} ({n(s)})
              </option>
            ))}
          </Select>
          <span className="tnum text-xs text-slate-500 sm:ml-auto">{rows.length} dossier(s)</span>
        </FilterBar>
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(r) => r.id}
          onRowClick={(r) => nav(`/reparations/${r.id}`)}
          emptyText="Aucun dossier dans votre périmètre."
          mobileCard={(r) => (
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-800">
                  {r.id} · {r.assetId}
                </span>
                <RepairBadge status={r.status} />
              </div>
              <div className="truncate text-sm text-slate-600">{r.description}</div>
              <div className="text-xs text-slate-500">
                {fmtDate(r.date)} · {garageName(state, r.garageId)} · {r.invoiced ? fcfa(r.invoiced) : r.quote ? fcfa(r.quote) : '—'}
              </div>
            </div>
          )}
        />
      </Card>
    </>
  )
}
