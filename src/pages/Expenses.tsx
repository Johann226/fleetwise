import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Clock, Fuel, Plus, Wallet, Wrench, X } from 'lucide-react'
import type { Expense } from '../data/types'
import { useStore } from '../store/store'
import { useToast } from '../components/toast'
import { Badge, Button, Card, Kpi, PageHeader, Select } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import { AssetLink, ExportButton, SearchInput } from '../components/common'
import { EXPENSE_CATEGORIES, ExpenseForm } from '../components/forms'
import { fcfa, fmtDate, num } from '../lib/format'
import { vehicleRights, visibleExpenses, visibleVehicles } from '../lib/access'
import { PERIOD_LABEL, VALIDATION_LABEL, VALIDATION_TONE, assetMap, orgName, periodStart, sum } from '../lib/selectors'
import type { Period } from '../lib/selectors'

export default function Expenses() {
  const { state, setExpenseStatus } = useStore()
  const toast = useToast()
  const sess = state.session!
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [period, setPeriod] = useState<Period>('annee')
  const [adding, setAdding] = useState(false)
  const category = params.get('categorie') ?? ''
  const status = params.get('statut') ?? ''
  const org = params.get('org') ?? ''
  const setP = (k: string, v: string) => {
    const n = new URLSearchParams(params)
    if (v) n.set(k, v)
    else n.delete(k)
    setParams(n, { replace: true })
  }
  const am = useMemo(() => assetMap(state), [state])
  const all = useMemo(() => visibleExpenses(state, sess), [state, sess])
  const rows = useMemo(() => {
    const s = periodStart(period)
    const t = q.trim().toLowerCase()
    return all
      .filter((e) => e.date >= s && (!category || e.category === category) && (!status || e.status === status) && (!org || e.orgId === org) && (!t || [e.id, e.assetId, e.supplier, e.description, e.invoiceRef, am.get(e.assetId)?.plate].some((x) => x?.toLowerCase().includes(t))))
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [all, period, category, status, org, q, am])
  const valid = rows.filter((e) => e.status !== 'rejete')
  const payable = visibleVehicles(state, sess).filter((v) => v.status !== 'sorti' && vehicleRights(state, sess, v).finance)
  const canValidate = (e: Expense) => (sess.role === 'proprietaire' || sess.role === 'beneficiaire') && e.orgId === sess.orgId

  return (
    <>
      <PageHeader
        title={sess.role === 'centrale' ? 'Dépenses et factures' : `Dépenses de ${orgName(state, sess.orgId)}`}
        description={sess.role === 'centrale' ? 'Toutes les dépenses enregistrées par les organisations, par véhicule.' : 'Seules les dépenses réglées par votre organisation sont visibles : les données financières internes des autres organisations ne sont pas partagées.'}
        actions={
          <>
            <ExportButton filename="depenses" headers={['N°', 'Date', 'Véhicule', 'Immatriculation', 'Organisation', 'Catégorie', 'Fournisseur', 'Litres', 'Montant (FCFA)', 'Statut', 'Justificatif', 'Description', 'Dossier']} rows={() => rows.map((e) => [e.id, fmtDate(e.date), e.assetId, am.get(e.assetId)?.plate, orgName(state, e.orgId), e.category, e.supplier, e.quantity ?? '', e.amount, VALIDATION_LABEL[e.status], e.invoiceRef, e.description, e.repairId ?? ''])} />
            {sess.role !== 'centrale' && payable.length > 0 && (
              <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
                Enregistrer une dépense
              </Button>
            )}
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Wallet} tone="indigo" label="Total" value={fcfa(sum(valid))} hint={PERIOD_LABEL[period]} />
        <Kpi icon={Fuel} tone="blue" label="Carburant" value={fcfa(sum(valid.filter((e) => e.category === 'Carburant')))} onClick={() => setP('categorie', 'Carburant')} />
        <Kpi icon={Wrench} label="Réparations" value={fcfa(sum(valid.filter((e) => e.category === 'Réparation')))} onClick={() => setP('categorie', 'Réparation')} />
        <Kpi icon={Clock} tone="orange" label="En attente de validation" value={num(rows.filter((e) => e.status === 'attente').length)} onClick={() => setP('statut', 'attente')} />
      </div>
      <Card className="mt-4">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Véhicule, fournisseur, justificatif…" />
          <Select value={period} onChange={(e) => setPeriod(e.target.value as Period)} className="sm:w-44">
            {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
              <option key={p} value={p}>
                {PERIOD_LABEL[p]}
              </option>
            ))}
          </Select>
          <Select value={category} onChange={(e) => setP('categorie', e.target.value)} className="sm:w-48">
            <option value="">Toutes catégories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setP('statut', e.target.value)} className="sm:w-40">
            <option value="">Tous statuts</option>
            <option value="valide">Validées</option>
            <option value="attente">En attente</option>
            <option value="rejete">Rejetées</option>
          </Select>
          {sess.role === 'centrale' && (
            <Select value={org} onChange={(e) => setP('org', e.target.value)} className="sm:w-40">
              <option value="">Toutes organisations</option>
              {state.organizations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.short}
                </option>
              ))}
            </Select>
          )}
          <span className="tnum text-xs text-slate-500 sm:ml-auto">{rows.length} dépense(s)</span>
        </FilterBar>
        <DataTable
          rows={rows}
          rowKey={(e) => e.id}
          emptyText="Aucune dépense avec ces filtres."
          columns={[
            { key: 'd', header: 'Date', sort: (e) => e.date, render: (e) => fmtDate(e.date) },
            { key: 'v', header: 'Véhicule', sort: (e) => e.assetId, render: (e) => <AssetLink asset={am.get(e.assetId)} /> },
            { key: 'c', header: 'Catégorie', sort: (e) => e.category, render: (e) => e.category },
            { key: 's', header: 'Fournisseur', hideOnMobile: true, render: (e) => <span className="block max-w-52 truncate">{e.supplier}</span> },
            ...(sess.role === 'centrale' ? [{ key: 'o', header: 'Payé par', render: (e: Expense) => orgName(state, e.orgId) }] : []),
            { key: 'm', header: 'Montant', align: 'right', sort: (e) => e.amount, render: (e) => <span className="font-medium">{fcfa(e.amount)}</span> },
            { key: 'st', header: 'Statut', sort: (e) => e.status, render: (e) => <Badge tone={VALIDATION_TONE[e.status]}>{VALIDATION_LABEL[e.status]}</Badge> },
            {
              key: 'a',
              header: '',
              render: (e) =>
                canValidate(e) && e.status === 'attente' ? (
                  <div className="flex gap-1">
                    <Button size="sm" variant="success" icon={Check} onClick={() => toast.result(setExpenseStatus(e.id, 'valide'))}>
                      Valider
                    </Button>
                    <Button size="sm" variant="danger" icon={X} onClick={() => toast.result(setExpenseStatus(e.id, 'rejete'))}>
                      Rejeter
                    </Button>
                  </div>
                ) : null,
            },
          ]}
          mobileCard={(e) => (
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-800">
                  {e.category} · {e.assetId}
                </span>
                <span className="tnum font-semibold">{fcfa(e.amount)}</span>
              </div>
              <div className="text-xs text-slate-500">
                {fmtDate(e.date)} · {e.supplier} · {VALIDATION_LABEL[e.status]}
              </div>
            </div>
          )}
        />
      </Card>
      {adding && <ExpenseForm open onClose={() => setAdding(false)} vehicles={payable} />}
    </>
  )
}
