import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Ban, Car, CheckCircle2, Construction, Plus, Wrench, Zap } from 'lucide-react'
import type { AssetKind, AssetStatus } from '../data/types'
import { useStore } from '../store/store'
import { AssetThumb, Badge, Button, Card, Kpi, PageHeader, Select } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import type { Column } from '../components/DataTable'
import { AssetStatusBadge, ExportButton, SearchInput } from '../components/common'
import { AssetForm } from '../components/forms'
import { fcfa, fmtDate, num } from '../lib/format'
import { STATUS_LABEL, assetPath, costByAsset, isOverdue } from '../lib/selectors'
import type { Asset } from '../data/types'

const STATUSES = Object.keys(STATUS_LABEL) as AssetStatus[]

export default function Fleet({ kind }: { kind: AssetKind }) {
  const { state } = useStore()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const isVeh = kind === 'vehicule'

  const filter = (key: string) => params.get(key) ?? ''
  const setFilter = (key: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(key, v)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const all = useMemo(() => state.assets.filter((a) => a.kind === kind), [state.assets, kind])
  const costs = useMemo(() => costByAsset(state), [state])
  const drivers = useMemo(() => new Map(state.drivers.map((d) => [d.id, d])), [state.drivers])
  const opts = (f: (a: Asset) => string | undefined) => [...new Set(all.map(f).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'fr'))

  const rows = useMemo(() => {
    const filter = (key: string) => params.get(key) ?? ''
    const t = q.trim().toLowerCase()
    return all.filter(
      (a) =>
        (!filter('statut') || a.status === filter('statut')) &&
        (!filter('categorie') || a.category === filter('categorie')) &&
        (!filter('marque') || a.brand === filter('marque')) &&
        (!filter('site') || a.site === filter('site')) &&
        (!filter('responsable') || a.responsibleId === filter('responsable')) &&
        (!t || [a.id, a.plate, a.brand, a.model, a.category, a.site, a.service, drivers.get(a.responsibleId ?? '')?.name].some((v) => v?.toLowerCase().includes(t))),
    )
  }, [all, q, params, drivers])

  const count = (s: AssetStatus) => all.filter((a) => a.status === s).length
  const meter = (a: Asset) => (isVeh ? a.mileage : a.hours) ?? 0
  const unit = isVeh ? 'km' : 'h'
  const nextMeter = (a: Asset) => (isVeh ? a.nextServiceKm : a.nextServiceHours)

  const columns: Column<Asset>[] = [
    {
      key: 'id',
      header: 'ID interne',
      sort: (a) => a.id,
      render: (a) => (
        <div className="flex items-center gap-2.5">
          <AssetThumb hue={a.hue} kind={a.kind} category={a.category} photo={a.photo} size="sm" />
          <span className="font-medium text-slate-900">{a.id}</span>
        </div>
      ),
    },
    ...(isVeh ? [{ key: 'plate', header: 'Immatriculation', sort: (a: Asset) => a.plate ?? '', render: (a: Asset) => <span className="font-mono text-xs">{a.plate}</span> }] : []),
    { key: 'model', header: 'Marque et modèle', sort: (a) => `${a.brand} ${a.model}`, render: (a) => `${a.brand} ${a.model}` },
    { key: 'cat', header: 'Catégorie', sort: (a) => a.category, render: (a) => (a.kva ? `${a.category} · ${a.kva} kVA` : a.category) },
    { key: 'meter', header: isVeh ? 'Kilométrage' : 'Heures moteur', align: 'right', sort: meter, render: (a) => `${num(meter(a))} ${unit}` },
    { key: 'site', header: isVeh ? 'Site ou service' : 'Site ou chantier', sort: (a) => a.site, hideOnMobile: true, render: (a) => <span title={a.service}>{a.site}</span> },
    { key: 'resp', header: 'Responsable', sort: (a) => drivers.get(a.responsibleId ?? '')?.name ?? '', hideOnMobile: true, render: (a) => drivers.get(a.responsibleId ?? '')?.name ?? '—' },
    { key: 'status', header: 'Statut', sort: (a) => a.status, render: (a) => <AssetStatusBadge status={a.status} /> },
    { key: 'last', header: 'Dernière intervention', sort: (a) => a.lastServiceDate, hideOnMobile: true, render: (a) => fmtDate(a.lastServiceDate) },
    {
      key: 'next',
      header: 'Prochaine échéance',
      sort: (a) => a.nextServiceDate,
      render: (a) => (
        <span className={isOverdue(a) ? 'font-medium text-red-600' : ''}>
          {fmtDate(a.nextServiceDate)}
          {nextMeter(a) ? <span className="block text-xs text-slate-500">ou {num(nextMeter(a)!)} {unit}</span> : null}
        </span>
      ),
    },
    { key: 'cost', header: 'Coût annuel cumulé', align: 'right', sort: (a) => costs.get(a.id) ?? 0, render: (a) => <span className="font-medium">{fcfa(costs.get(a.id) ?? 0)}</span> },
  ]

  const exportRows = () =>
    rows.map((a) => [a.id, a.plate ?? '', `${a.brand} ${a.model}`, a.category, a.kva ?? '', meter(a), a.site, a.service, drivers.get(a.responsibleId ?? '')?.name ?? '', STATUS_LABEL[a.status], fmtDate(a.lastServiceDate), fmtDate(a.nextServiceDate), nextMeter(a) ?? '', costs.get(a.id) ?? 0])

  const gensets = all.filter((a) => a.category === 'Groupe électrogène')

  return (
    <>
      <PageHeader
        title={isVeh ? 'Parc automobile' : 'Équipements et engins'}
        description={isVeh ? 'Registre des véhicules : identification, affectation, statut, échéances et coûts.' : 'Engins de terrassement et de bitumage, groupes électrogènes, compresseurs et tours d’éclairage suivis dans la même plateforme.'}
        actions={
          <>
            <ExportButton
              filename={isVeh ? 'parc-automobile' : 'equipements'}
              headers={['ID', 'Immatriculation', 'Marque et modèle', 'Catégorie', 'kVA', isVeh ? 'Kilométrage' : 'Heures moteur', 'Site', 'Service', 'Responsable', 'Statut', 'Dernière intervention', 'Prochaine échéance', isVeh ? 'Échéance km' : 'Échéance heures', 'Coût annuel (FCFA)']}
              rows={exportRows}
            />
            <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
              {isVeh ? 'Ajouter un véhicule' : 'Ajouter un équipement'}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi icon={isVeh ? Car : Construction} label={isVeh ? 'Véhicules' : 'Équipements'} value={num(all.length)} onClick={() => setFilter('statut', '')} />
        <Kpi icon={CheckCircle2} tone="green" label="Disponibles" value={num(count('disponible'))} onClick={() => setFilter('statut', 'disponible')} />
        <Kpi icon={isVeh ? Car : Construction} tone="blue" label="Affectés / en mission" value={num(count('affecte') + count('mission'))} onClick={() => setFilter('statut', 'affecte')} />
        <Kpi icon={Wrench} tone="orange" label="En maintenance" value={num(count('maintenance'))} onClick={() => setFilter('statut', 'maintenance')} />
        {isVeh ? (
          <Kpi icon={Ban} tone="red" label="Immobilisés" value={num(count('immobilise'))} onClick={() => setFilter('statut', 'immobilise')} />
        ) : (
          <Kpi icon={Zap} tone="indigo" label="Groupes électrogènes" value={num(gensets.length)} hint={`${num(gensets.reduce((t, a) => t + (a.kva ?? 0), 0))} kVA installés`} onClick={() => setFilter('categorie', 'Groupe électrogène')} />
        )}
      </div>

      <Card className="mt-4">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder={isVeh ? 'ID, immatriculation, modèle…' : 'ID, modèle, chantier…'} />
          <Select value={filter('statut')} onChange={(e) => setFilter('statut', e.target.value)} className="sm:w-48">
            <option value="">Tous les statuts</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]} ({count(s)})
              </option>
            ))}
          </Select>
          <Select value={filter('categorie')} onChange={(e) => setFilter('categorie', e.target.value)} className="sm:w-48">
            <option value="">Toutes catégories</option>
            {opts((a) => a.category).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select value={filter('marque')} onChange={(e) => setFilter('marque', e.target.value)} className="sm:w-44">
            <option value="">Toutes marques</option>
            {opts((a) => a.brand).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select value={filter('site')} onChange={(e) => setFilter('site', e.target.value)} className="sm:w-56">
            <option value="">Tous les sites</option>
            {opts((a) => a.site).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select value={filter('responsable')} onChange={(e) => setFilter('responsable', e.target.value)} className="sm:w-52">
            <option value="">Tous responsables</option>
            {opts((a) => a.responsibleId).map((id) => (
              <option key={id} value={id}>
                {drivers.get(id)?.name ?? id}
              </option>
            ))}
          </Select>
          {(q || [...params.keys()].length > 0) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQ('')
                setParams({}, { replace: true })
              }}
            >
              Réinitialiser
            </Button>
          )}
          <span className="tnum text-xs text-slate-500 sm:ml-auto">
            {rows.length} {isVeh ? 'véhicule' : 'équipement'}
            {rows.length > 1 ? 's' : ''}
          </span>
        </FilterBar>
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(a) => a.id}
          onRowClick={(a) => nav(assetPath(a))}
          initialSort={{ key: 'id', dir: 'asc' }}
          mobileCard={(a) => (
            <div className="flex items-start gap-3">
              <AssetThumb hue={a.hue} kind={a.kind} category={a.category} photo={a.photo} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-900">{a.id}</span>
                  <AssetStatusBadge status={a.status} />
                </div>
                <div className="text-sm text-slate-600">
                  {a.brand} {a.model} · {a.plate ?? a.category}
                </div>
                <div className="tnum mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
                  <span>
                    {num(meter(a))} {unit}
                  </span>
                  <span>{a.site}</span>
                  <span>{fcfa(costs.get(a.id) ?? 0)}</span>
                  {isOverdue(a) && <Badge tone="red">Échéance dépassée</Badge>}
                </div>
              </div>
            </div>
          )}
        />
      </Card>

      {adding && <AssetForm open onClose={() => setAdding(false)} kind={kind} />}
    </>
  )
}
