import { useMemo, useState } from 'react'
import { Users } from 'lucide-react'
import type { Asset, User } from '../data/types'
import { useStore } from '../store/store'
import { Badge, Button, Card, CardHeader, PageHeader } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import type { Column } from '../components/DataTable'
import { AssetLink, ExportButton, SearchInput } from '../components/common'
import { DriversModal } from '../components/forms'
import { grantLabel } from '../components/Layout'
import { DAY, fmtDate } from '../lib/format'
import { vehicleRights, visibleVehicles } from '../lib/access'
import { orgName, userName } from '../lib/selectors'

export default function People() {
  const { state } = useStore()
  const sess = state.session!
  const role = sess.role
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Asset>()
  const vehicles = useMemo(() => visibleVehicles(state, sess).filter((v) => v.status !== 'sorti'), [state, sess])
  const people = useMemo(() => {
    const inScope = (u: User) => (role === 'centrale' ? u.roles.some((g) => g.role !== 'admin' && g.role !== 'garage') : u.roles.some((g) => g.orgId === sess.orgId && g.role !== 'admin'))
    const t = q.trim().toLowerCase()
    return state.users.filter((u) => inScope(u) && (!t || [u.name, u.title, u.phone].some((x) => x.toLowerCase().includes(t))))
  }, [state.users, role, sess.orgId, q])
  const authorizedOn = (u: User) => state.assets.filter((v) => v.authorizedDriverIds.includes(u.id) && v.status !== 'sorti')
  const licenceSoon = (u: User) => !!u.licence && new Date(u.licence.expires).getTime() < Date.now() + 60 * DAY

  const columns: Column<User>[] = [
    { key: 'name', header: 'Nom', sort: (u) => u.name, render: (u) => <span className="min-w-0"><span className="block font-medium text-slate-800">{u.name}</span><span className="block text-xs text-slate-500">{u.title}</span></span> },
    { key: 'roles', header: 'Rôles', render: (u) => <div className="flex flex-wrap gap-1">{u.roles.filter((g) => role === 'centrale' || g.orgId === sess.orgId).map((g) => <Badge key={`${g.role}${g.orgId}`} tone={g.role === 'chauffeur' ? 'blue' : 'indigo'} dot={false}>{grantLabel(state, g)}</Badge>)}</div> },
    { key: 'phone', header: 'Téléphone', hideOnMobile: true, render: (u) => u.phone },
    { key: 'lic', header: 'Permis', sort: (u) => u.licence?.expires ?? '', render: (u) => (u.licence ? <span className={licenceSoon(u) ? 'font-medium text-amber-600' : ''}>{u.licence.category} · {fmtDate(u.licence.expires)}</span> : '—') },
    { key: 'veh', header: 'Autorisé sur', render: (u) => authorizedOn(u).map((v) => v.id).join(', ') || '—' },
    { key: 'st', header: 'Compte', render: (u) => (u.active ? <Badge tone="green">Actif</Badge> : <Badge tone="gray">Désactivé</Badge>) },
  ]

  return (
    <>
      <PageHeader
        title={role === 'beneficiaire' ? 'Chauffeurs autorisés' : 'Responsables et conducteurs'}
        description={role === 'beneficiaire' ? 'Désignez, véhicule par véhicule, les chauffeurs de votre organisation autorisés à conduire.' : 'Responsables, chauffeurs et autorisations de conduite de votre périmètre. Les comptes sont créés par l’administrateur de la plateforme.'}
        actions={<ExportButton filename="conducteurs" headers={['Nom', 'Fonction', 'Rôles', 'Téléphone', 'Permis', 'Expiration du permis', 'Véhicules autorisés']} rows={() => people.map((u) => [u.name, u.title, u.roles.map((g) => grantLabel(state, g)).join(' | '), u.phone, u.licence?.category ?? '', fmtDate(u.licence?.expires), authorizedOn(u).map((v) => v.id).join(', ')])} />}
      />

      {role !== 'centrale' && (
        <Card className="mb-4">
          <CardHeader title="Véhicules et chauffeurs autorisés" subtitle={role === 'proprietaire' ? 'Pour un véhicule affecté, ce sont les chauffeurs du bénéficiaire (lecture seule)' : 'Un chauffeur ne peut démarrer un déplacement que sur un véhicule pour lequel il est autorisé'} />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-slate-50/70 text-left text-xs text-slate-500">
                  <th className="px-4 py-2 font-medium">Véhicule</th>
                  <th className="px-4 py-2 font-medium">Exploité par</th>
                  <th className="px-4 py-2 font-medium">Responsable local</th>
                  <th className="px-4 py-2 font-medium">Chauffeurs autorisés</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody>
                {vehicles.map((v) => (
                  <tr key={v.id} className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-2.5">
                      <AssetLink asset={v} />
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{orgName(state, v.holderOrgId ?? v.ownerOrgId)}</td>
                    <td className="px-4 py-2.5 text-slate-600">{userName(state, v.localManagerId)}</td>
                    <td className="px-4 py-2.5 text-slate-700">{v.authorizedDriverIds.length ? v.authorizedDriverIds.map((id) => userName(state, id)).join(', ') : <span className="text-amber-600">Aucun</span>}</td>
                    <td className="px-4 py-2.5 text-right">
                      {vehicleRights(state, sess, v).manageOps && (
                        <Button size="sm" icon={Users} onClick={() => setEdit(v)}>
                          Modifier
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card>
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Nom, fonction, téléphone…" />
          <span className="tnum text-xs text-slate-500 sm:ml-auto">{people.length} personne(s)</span>
        </FilterBar>
        <DataTable
          rows={people}
          columns={columns}
          rowKey={(u) => u.id}
          initialSort={{ key: 'name', dir: 'asc' }}
          mobileCard={(u) => (
            <div>
              <div className="font-medium text-slate-800">{u.name}</div>
              <div className="text-xs text-slate-500">
                {u.title} · {u.roles.map((g) => grantLabel(state, g)).join(' · ')}
              </div>
              <div className="text-xs text-slate-500">Autorisé sur : {authorizedOn(u).map((v) => v.id).join(', ') || '—'}</div>
            </div>
          )}
        />
      </Card>
      {edit && <DriversModal open onClose={() => setEdit(undefined)} vehicle={edit} />}
    </>
  )
}
