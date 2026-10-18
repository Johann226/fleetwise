import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { clsx } from 'clsx'
import { AlertTriangle, ClipboardCheck, Hammer, Plus, Wallet, Wrench } from 'lucide-react'
import type { RepairOrder, RepairStatus } from '../data/types'
import { useStore } from '../store/store'
import { Badge, Button, Card, Kpi, PageHeader, Select } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import { AssetLink, ExportButton, RepairBadge, SearchInput } from '../components/common'
import { RepairForm } from '../components/forms'
import { fcfa, fmtDate, num } from '../lib/format'
import { OPEN_REPAIR, REPAIR_FLOW, REPAIR_LABEL, URGENCY, assetMap, repairOverrun } from '../lib/selectors'

export default function Repairs() {
  const { state } = useStore()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [garage, setGarage] = useState('')
  const [creating, setCreating] = useState(false)
  const statut = params.get('statut') ?? ''
  const vue = params.get('vue') ?? ''
  const am = useMemo(() => assetMap(state), [state])
  const garages = useMemo(() => new Map(state.garages.map((g) => [g.id, g])), [state.garages])

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams()
    if (v) next.set(k, v)
    setParams(next, { replace: true })
  }

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return state.repairs.filter((r) => {
      if (statut === 'ouverts' ? !OPEN_REPAIR.includes(r.status) : statut && r.status !== statut) return false
      if (vue === 'ecarts' && repairOverrun(r) <= 0) return false
      if (garage && r.garageId !== garage) return false
      return !t || [r.id, r.assetId, r.description, am.get(r.assetId)?.plate, r.declarant].some((v) => v?.toLowerCase().includes(t))
    })
  }, [state.repairs, statut, vue, garage, q, am])

  const open = state.repairs.filter((r) => OPEN_REPAIR.includes(r.status))
  const pending = state.repairs.filter((r) => r.status === 'validation')
  const working = state.repairs.filter((r) => r.status === 'en_cours' || r.status === 'approuve')
  const overruns = state.repairs.filter((r) => repairOverrun(r) > 0)
  const committed = open.reduce((t, r) => t + (r.approved ?? 0), 0)
  const countBy = (s: RepairStatus) => state.repairs.filter((r) => r.status === s).length

  const amount = (r: RepairOrder) => r.invoiced ?? r.approved ?? r.quote ?? r.estimate

  return (
    <>
      <PageHeader
        title="Ordres de réparation"
        description="Déclaration, diagnostic, devis, validation, travaux, réception et clôture — avec contrôle des écarts de coût."
        actions={
          <>
            <ExportButton
              filename="ordres-de-reparation"
              headers={['N° ordre', 'Date', 'Actif', 'Description', 'Urgence', 'Garage', 'Statut', 'Estimé', 'Devis', 'Approuvé', 'Facturé', 'Écart']}
              rows={() => rows.map((r) => [r.id, fmtDate(r.date), r.assetId, r.description, URGENCY[r.urgency][0], garages.get(r.garageId ?? '')?.name ?? '', REPAIR_LABEL[r.status], r.estimate, r.quote ?? '', r.approved ?? '', r.invoiced ?? '', repairOverrun(r) || ''])}
            />
            <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
              Nouvel ordre
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi icon={Wrench} label="Ordres ouverts" value={num(open.length)} onClick={() => setParam('statut', 'ouverts')} />
        <Kpi icon={ClipboardCheck} tone="orange" label="Devis à valider" value={num(pending.length)} hint={fcfa(pending.reduce((t, r) => t + (r.quote ?? 0), 0))} onClick={() => setParam('statut', 'validation')} />
        <Kpi icon={Hammer} tone="indigo" label="Approuvés / en cours" value={num(working.length)} onClick={() => setParam('statut', 'en_cours')} />
        <Kpi icon={Wallet} tone="blue" label="Montants engagés" value={fcfa(committed)} hint="Approuvés, ordres ouverts" />
        <Kpi icon={AlertTriangle} tone="red" label="Factures > devis" value={num(overruns.length)} hint={fcfa(overruns.reduce((t, r) => t + repairOverrun(r), 0))} onClick={() => setParam('vue', 'ecarts')} />
      </div>

      <Card className="mt-4">
        <div className="flex gap-1.5 overflow-x-auto border-b border-line p-3">
          <button onClick={() => setParam('', '')} className={clsx('rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap', !statut && !vue ? 'bg-ink-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}>
            Tous ({state.repairs.length})
          </button>
          {[...REPAIR_FLOW, 'refuse' as const].map((s) => (
            <button key={s} onClick={() => setParam('statut', s)} className={clsx('rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap', statut === s ? 'bg-ink-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}>
              {REPAIR_LABEL[s]} ({countBy(s)})
            </button>
          ))}
          <button onClick={() => setParam('vue', 'ecarts')} className={clsx('rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap', vue === 'ecarts' ? 'bg-red-600 text-white' : 'bg-red-50 text-red-700 hover:bg-red-100')}>
            Écarts facture / devis ({overruns.length})
          </button>
        </div>
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="N° d’ordre, actif, description…" />
          <Select value={garage} onChange={(e) => setGarage(e.target.value)} className="sm:w-52">
            <option value="">Tous les garages</option>
            {state.garages.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
          <span className="tnum text-xs text-slate-500 sm:ml-auto">{rows.length} ordre(s)</span>
        </FilterBar>
        <DataTable
          rows={rows}
          rowKey={(r) => r.id}
          onRowClick={(r) => nav(`/reparations/${r.id}`)}
          initialSort={{ key: 'date', dir: 'desc' }}
          columns={[
            { key: 'id', header: 'N° ordre', sort: (r) => r.id, render: (r) => <span className="font-medium text-slate-900">{r.id}</span> },
            { key: 'date', header: 'Date', sort: (r) => r.date, render: (r) => fmtDate(r.date) },
            { key: 'asset', header: 'Actif', sort: (r) => r.assetId, render: (r) => <AssetLink asset={am.get(r.assetId)} id={r.assetId} /> },
            { key: 'desc', header: 'Description', className: 'max-w-72 truncate', render: (r) => <span title={r.description}>{r.description}</span> },
            { key: 'urg', header: 'Urgence', sort: (r) => ['faible', 'normale', 'haute', 'critique'].indexOf(r.urgency), hideOnMobile: true, render: (r) => <Badge tone={URGENCY[r.urgency][1]} dot={false}>{URGENCY[r.urgency][0]}</Badge> },
            { key: 'garage', header: 'Garage', hideOnMobile: true, render: (r) => garages.get(r.garageId ?? '')?.name ?? 'À déterminer' },
            { key: 'st', header: 'Statut', sort: (r) => REPAIR_FLOW.indexOf(r.status), render: (r) => <RepairBadge status={r.status} /> },
            { key: 'amount', header: 'Montant', align: 'right', sort: amount, render: (r) => <span className="font-medium">{fcfa(amount(r))}</span> },
            {
              key: 'gap',
              header: 'Écart',
              align: 'right',
              sort: repairOverrun,
              render: (r) => (repairOverrun(r) > 0 ? <span className="font-medium text-red-600">+{fcfa(repairOverrun(r))}</span> : <span className="text-slate-400">—</span>),
            },
          ]}
          mobileCard={(r) => (
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-900">{r.id}</span>
                <RepairBadge status={r.status} />
              </div>
              <div className="truncate text-sm text-slate-600">
                {r.assetId} · {r.description}
              </div>
              <div className="tnum mt-1 flex gap-3 text-xs text-slate-500">
                <span>{fmtDate(r.date)}</span>
                <span className="font-medium text-slate-700">{fcfa(amount(r))}</span>
                {repairOverrun(r) > 0 && <span className="text-red-600">+{fcfa(repairOverrun(r))}</span>}
              </div>
            </div>
          )}
        />
      </Card>

      {creating && <RepairForm open onClose={() => setCreating(false)} />}
    </>
  )
}
