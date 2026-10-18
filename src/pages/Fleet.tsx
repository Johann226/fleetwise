import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeftRight, Ban, Car, CheckCircle2, Plus, Upload, Wrench } from 'lucide-react'
import type { Asset, AssetStatus } from '../data/types'
import { useStore } from '../store/store'
import { AssetThumb, Badge, Button, Card, Kpi, PageHeader, Select } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import type { Column } from '../components/DataTable'
import { AssetStatusBadge, ExportButton, MaintBadge, SearchInput } from '../components/common'
import { VehicleForm } from '../components/forms'
import { fcfa, fmtDate, num } from '../lib/format'
import { visibleExpenses, visibleVehicles } from '../lib/access'
import { MAINT_LABEL, STATUS_LABEL, assetPath, orgName, userName, vehicleMaint, ytdOf } from '../lib/selectors'

const STATUSES = Object.keys(STATUS_LABEL) as AssetStatus[]

export default function Fleet() {
  const { state } = useStore()
  const nav = useNavigate()
  const sess = state.session!
  const role = sess.role
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)

  const filter = (key: string) => params.get(key) ?? ''
  const setFilter = (key: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(key, v)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const all = useMemo(() => visibleVehicles(state, sess), [state, sess])
  const costs = useMemo(() => {
    const m = new Map<string, number>()
    ytdOf(visibleExpenses(state, sess)).forEach((e) => m.set(e.assetId, (m.get(e.assetId) ?? 0) + e.amount))
    return m
  }, [state, sess])
  const opts = (f: (a: Asset) => string | undefined) => [...new Set(all.map(f).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'fr'))

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    const f = (key: string) => params.get(key) ?? ''
    return all.filter(
      (a) =>
        (f('statut') ? a.status === f('statut') : a.status !== 'sorti') &&
        (!f('categorie') || a.category === f('categorie')) &&
        (!f('proprietaire') || a.ownerOrgId === f('proprietaire')) &&
        (!f('beneficiaire') || (f('beneficiaire') === 'aucun' ? !a.holderOrgId : a.holderOrgId === f('beneficiaire'))) &&
        (!f('entretien') || vehicleMaint(a) === f('entretien')) &&
        (!t || [a.id, a.plate, a.inventoryCode, a.vin, a.brand, a.model, a.category, a.site].some((v) => v?.toLowerCase().includes(t))),
    )
  }, [all, q, params])

  const count = (s: AssetStatus) => all.filter((a) => a.status === s).length
  const showFinance = role !== 'garage'

  const columns: Column<Asset>[] = [
    {
      key: 'id',
      header: 'Véhicule',
      sort: (a) => a.id,
      render: (a) => (
        <div className="flex items-center gap-2.5">
          <AssetThumb hue={a.hue} category={a.category} photo={a.photo} size="sm" />
          <span className="min-w-0">
            <span className="block font-medium text-slate-900">{a.id}</span>
            <span className="block text-xs text-slate-500">{a.inventoryCode || 'Code d’inventaire non saisi'}</span>
          </span>
        </div>
      ),
    },
    { key: 'plate', header: 'Immatriculation', sort: (a) => a.plate, render: (a) => <span className="font-mono text-xs">{a.plate}</span> },
    { key: 'model', header: 'Marque et modèle', sort: (a) => `${a.brand} ${a.model}`, render: (a) => `${a.brand} ${a.model}` },
    { key: 'owner', header: 'Propriétaire', sort: (a) => orgName(state, a.ownerOrgId), render: (a) => orgName(state, a.ownerOrgId) },
    { key: 'holder', header: 'Bénéficiaire', sort: (a) => orgName(state, a.holderOrgId), render: (a) => (a.holderOrgId ? <span className="text-brand-600">{orgName(state, a.holderOrgId)}</span> : <span className="text-slate-400">—</span>) },
    { key: 'km', header: 'Kilométrage', align: 'right', sort: (a) => a.mileage, render: (a) => `${num(a.mileage)} km` },
    { key: 'driver', header: 'Chauffeur autorisé', hideOnMobile: true, sort: (a) => userName(state, a.authorizedDriverIds[0]), render: (a) => (a.authorizedDriverIds.length ? `${userName(state, a.authorizedDriverIds[0])}${a.authorizedDriverIds.length > 1 ? ` +${a.authorizedDriverIds.length - 1}` : ''}` : '—') },
    { key: 'status', header: 'Statut', sort: (a) => a.status, render: (a) => <AssetStatusBadge status={a.status} /> },
    { key: 'next', header: 'Prochain entretien', sort: (a) => a.nextServiceDate ?? '9', render: (a) => <div className="flex flex-col items-start gap-0.5"><MaintBadge status={vehicleMaint(a)} /><span className="text-xs text-slate-500">{fmtDate(a.nextServiceDate)}{a.nextServiceKm ? ` · ${num(a.nextServiceKm)} km` : ''}</span></div> },
    ...(showFinance ? [{ key: 'cost', header: 'Dépenses (année)', align: 'right' as const, hideOnMobile: true, sort: (a: Asset) => costs.get(a.id) ?? 0, render: (a: Asset) => fcfa(costs.get(a.id) ?? 0) }] : []),
  ]

  const exportRows = () => rows.map((a) => [a.id, a.inventoryCode, a.plate, a.vin, `${a.brand} ${a.model}`, a.category, a.year, orgName(state, a.ownerOrgId), orgName(state, a.holderOrgId), a.mileage, fmtDate(a.mileageUpdatedAt), STATUS_LABEL[a.status], MAINT_LABEL[vehicleMaint(a)], fmtDate(a.nextServiceDate), a.nextServiceKm ?? '', a.authorizedDriverIds.map((id) => userName(state, id)).join(', '), costs.get(a.id) ?? 0])

  const title = role === 'beneficiaire' ? 'Véhicules mis à disposition' : role === 'proprietaire' ? `Parc de ${orgName(state, sess.orgId)}` : 'Parc automobile'
  const desc = role === 'beneficiaire' ? 'Véhicules reçus en affectation : vous les exploitez, la propriété reste à l’organisation d’origine.' : role === 'proprietaire' ? 'Véhicules dont votre organisation est propriétaire, y compris ceux mis à disposition d’autres organisations.' : 'Registre consolidé de toutes les organisations.'

  return (
    <>
      <PageHeader
        title={title}
        description={desc}
        actions={
          <>
            <ExportButton filename="parc-automobile" headers={['ID interne', 'Code d’inventaire', 'Immatriculation', 'VIN', 'Marque et modèle', 'Catégorie', 'Année', 'Propriétaire', 'Bénéficiaire', 'Kilométrage', 'Relevé du', 'Statut', 'Entretien', 'Prochain entretien', 'Échéance km', 'Chauffeurs autorisés', 'Dépenses année (FCFA)']} rows={exportRows} />
            {role === 'proprietaire' && (
              <>
                <Button icon={Upload} onClick={() => nav('/import')}>
                  Importer
                </Button>
                <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
                  Enregistrer un véhicule
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi icon={Car} label="Véhicules" value={num(all.filter((a) => a.status !== 'sorti').length)} hint={count('sorti') ? `${count('sorti')} sorti(s) du parc` : undefined} onClick={() => setFilter('statut', '')} />
        <Kpi icon={CheckCircle2} tone="green" label="Disponibles" value={num(count('disponible'))} onClick={() => setFilter('statut', 'disponible')} />
        <Kpi icon={ArrowLeftRight} tone="blue" label="Affectés / en mission" value={num(count('affecte') + count('mission'))} onClick={() => setFilter('statut', 'affecte')} />
        <Kpi icon={Wrench} tone="orange" label="En maintenance" value={num(count('maintenance'))} onClick={() => setFilter('statut', 'maintenance')} />
        <Kpi icon={Ban} tone="red" label="Immobilisés" value={num(count('immobilise'))} onClick={() => setFilter('statut', 'immobilise')} />
      </div>

      <Card className="mt-4">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="ID, immatriculation, code, VIN…" />
          <Select value={filter('statut')} onChange={(e) => setFilter('statut', e.target.value)} className="sm:w-48">
            <option value="">Tous les statuts (hors sortis)</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]} ({count(s)})
              </option>
            ))}
          </Select>
          <Select value={filter('categorie')} onChange={(e) => setFilter('categorie', e.target.value)} className="sm:w-44">
            <option value="">Toutes catégories</option>
            {opts((a) => a.category).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          {role === 'centrale' && (
            <Select value={filter('proprietaire')} onChange={(e) => setFilter('proprietaire', e.target.value)} className="sm:w-44">
              <option value="">Tous propriétaires</option>
              {opts((a) => a.ownerOrgId).map((id) => (
                <option key={id} value={id}>
                  {orgName(state, id)}
                </option>
              ))}
            </Select>
          )}
          {role !== 'beneficiaire' && (
            <Select value={filter('beneficiaire')} onChange={(e) => setFilter('beneficiaire', e.target.value)} className="sm:w-48">
              <option value="">Avec ou sans affectation</option>
              <option value="aucun">Sans affectation</option>
              {opts((a) => a.holderOrgId).map((id) => (
                <option key={id} value={id}>
                  Affecté à {orgName(state, id)}
                </option>
              ))}
            </Select>
          )}
          <Select value={filter('entretien')} onChange={(e) => setFilter('entretien', e.target.value)} className="sm:w-40">
            <option value="">Tout entretien</option>
            {(['retard', 'proche', 'a_venir'] as const).map((m) => (
              <option key={m} value={m}>
                {MAINT_LABEL[m]}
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
            {rows.length} véhicule{rows.length > 1 ? 's' : ''}
          </span>
        </FilterBar>
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(a) => a.id}
          onRowClick={(a) => nav(assetPath(a))}
          initialSort={{ key: 'id', dir: 'asc' }}
          emptyText={all.length ? 'Aucun véhicule ne correspond à ces filtres.' : 'Aucun véhicule dans votre périmètre.'}
          mobileCard={(a) => (
            <div className="flex items-start gap-3">
              <AssetThumb hue={a.hue} category={a.category} photo={a.photo} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-900">{a.id}</span>
                  <AssetStatusBadge status={a.status} />
                </div>
                <div className="truncate text-sm text-slate-600">
                  {a.brand} {a.model} · {a.plate}
                </div>
                <div className="tnum mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
                  <span>{num(a.mileage)} km</span>
                  <span>
                    {orgName(state, a.ownerOrgId)}
                    {a.holderOrgId && ` → ${orgName(state, a.holderOrgId)}`}
                  </span>
                  {vehicleMaint(a) === 'retard' && <Badge tone="red">Entretien en retard</Badge>}
                </div>
              </div>
            </div>
          )}
        />
      </Card>

      {adding && <VehicleForm open onClose={() => setAdding(false)} onSaved={(id) => nav(`/parc/${id}`)} />}
    </>
  )
}
