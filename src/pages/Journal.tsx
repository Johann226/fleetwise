import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock } from 'lucide-react'
import type { AuditEntity, AuditEntry } from '../data/types'
import { useStore } from '../store/store'
import { Card, PageHeader, Select } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import { ExportButton, SearchInput } from '../components/common'
import { fmtDateTime } from '../lib/format'
import { ROLE_META, visibleAudit } from '../lib/access'
import { orgName } from '../lib/selectors'

const ENTITY: Record<AuditEntity, string> = { vehicule: 'Véhicule', affectation: 'Affectation', deplacement: 'Déplacement', inspection: 'Inspection', incident: 'Incident', reparation: 'Réparation', devis: 'Devis', facture: 'Facture', maintenance: 'Maintenance', document: 'Document', compte: 'Compte', organisation: 'Organisation', garage: 'Garage', acces: 'Accès exceptionnel', import: 'Import' }
const roleLabel = (e: AuditEntry) => (e.role === 'systeme' ? 'Système' : ROLE_META[e.role].short)

export default function Journal() {
  const { state } = useStore()
  const sess = state.session!
  const [q, setQ] = useState('')
  const [entity, setEntity] = useState('')
  const all = useMemo(() => visibleAudit(state, sess).slice().reverse(), [state, sess])
  const rows = all.filter((e) => (!entity || e.entity === entity) && (!q.trim() || [e.action, e.userName, e.entityId, e.vehicleId, e.reason].some((x) => x?.toLowerCase().includes(q.trim().toLowerCase()))))
  return (
    <>
      <PageHeader
        title="Journal d’activité"
        description="Chaque action importante est horodatée avec son auteur, son rôle actif, le dossier concerné, l’ancienne et la nouvelle valeur et le motif."
        actions={<ExportButton filename="journal" headers={['Date', 'Utilisateur', 'Rôle actif', 'Organisation', 'Action', 'Type', 'Dossier', 'Véhicule', 'Ancienne valeur', 'Nouvelle valeur', 'Motif']} rows={() => rows.map((e) => [fmtDateTime(e.date), e.userName, roleLabel(e), orgName(state, e.orgId), e.action, ENTITY[e.entity], e.entityId, e.vehicleId ?? '', e.before ?? '', e.after ?? '', e.reason ?? ''])} />}
      />
      <div className="mb-4 flex items-start gap-2 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600 ring-1 ring-line ring-inset">
        <Lock className="mt-0.5 size-3.5 shrink-0" /> Journal en ajout seul : aucune entrée ne peut être modifiée ni supprimée depuis l’interface. Une correction crée une nouvelle entrée motivée. En production, il serait conservé côté serveur et protégé contre toute réécriture.
      </div>
      <Card>
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Action, utilisateur, dossier, motif…" />
          <Select value={entity} onChange={(e) => setEntity(e.target.value)} className="sm:w-48">
            <option value="">Tous les types</option>
            {(Object.keys(ENTITY) as AuditEntity[]).map((k) => (
              <option key={k} value={k}>
                {ENTITY[k]}
              </option>
            ))}
          </Select>
          <span className="tnum text-xs text-slate-500 sm:ml-auto">{rows.length} entrée(s)</span>
        </FilterBar>
        <DataTable
          rows={rows}
          rowKey={(e) => e.id}
          pageSize={20}
          emptyText="Aucune entrée dans votre périmètre."
          columns={[
            { key: 'd', header: 'Date et heure', sort: (e) => e.date, render: (e) => fmtDateTime(e.date) },
            { key: 'u', header: 'Utilisateur', sort: (e) => e.userName, render: (e) => <span>{e.userName}<span className="block text-xs text-slate-400">{roleLabel(e)}{e.orgId ? ` · ${orgName(state, e.orgId)}` : ''}</span></span> },
            { key: 'a', header: 'Action', render: (e) => <span className="block max-w-96 truncate" title={e.action}>{e.action}</span> },
            { key: 'x', header: 'Dossier', render: (e) => (e.vehicleId ? <Link to={`/parc/${e.vehicleId}`} className="text-brand-600 hover:underline">{e.entityId !== e.vehicleId ? `${e.entityId} · ` : ''}{e.vehicleId}</Link> : e.entityId) },
            { key: 'v', header: 'Avant → après', hideOnMobile: true, render: (e) => (e.before !== undefined || e.after !== undefined ? <span className="text-xs">{e.before ?? '—'} → {e.after ?? '—'}</span> : '') },
            { key: 'r', header: 'Motif', hideOnMobile: true, render: (e) => <span className="block max-w-56 truncate text-xs" title={e.reason}>{e.reason ?? ''}</span> },
          ]}
          mobileCard={(e) => (
            <div>
              <div className="text-sm text-slate-800">{e.action}</div>
              <div className="text-xs text-slate-500">
                {fmtDateTime(e.date)} · {e.userName} ({roleLabel(e)}) · {e.vehicleId ?? e.entityId}
              </div>
              {e.reason && <div className="text-xs text-slate-500 italic">Motif : {e.reason}</div>}
            </div>
          )}
        />
      </Card>
    </>
  )
}
