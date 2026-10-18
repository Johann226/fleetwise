import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarClock, FileCheck2, FilePlus2, FileWarning, FileX2, RefreshCw } from 'lucide-react'
import type { AssetDocument, DocType } from '../data/types'
import { useStore } from '../store/store'
import { useToast } from '../components/toast'
import { Badge, Button, Card, Field, Input, Kpi, Modal, PageHeader, Select, Tabs } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import { AssetLink, ExportButton, SearchInput } from '../components/common'
import { DAY, addDays, fmtDate, fromInputDate, num, toInputDate, todayIso } from '../lib/format'
import { DOC_LABEL, DOC_TONE, assetMap, docStatus } from '../lib/selectors'
import { vehicleRights, visibleDocuments, visibleVehicles } from '../lib/access'
import type { DocStatus } from '../lib/selectors'

const DOC_TYPES: DocType[] = ['Carte grise', 'Assurance', 'Visite technique', 'Garantie', "Facture d'achat", 'Contrat', 'Rapport de maintenance', 'Facture de réparation', 'État des lieux']
const VALIDITY: Partial<Record<DocType, number>> = { Assurance: 365, 'Visite technique': 180, Garantie: 1095, Contrat: 365 }

export default function Documents() {
  const { state } = useStore()
  const [params, setParams] = useSearchParams()
  const statut = (params.get('statut') ?? '') as DocStatus | ''
  const actif = params.get('actif') ?? ''
  const [tab, setTab] = useState<'echeances' | 'tous'>(statut || actif ? 'tous' : 'echeances')
  const [type, setType] = useState('')
  const [q, setQ] = useState(actif)
  const [renew, setRenew] = useState<AssetDocument | null>(null)
  const [adding, setAdding] = useState(false)
  const am = useMemo(() => assetMap(state), [state])
  const sess = state.session!
  const canEdit = (assetId: string) => { const v = am.get(assetId); return !!v && vehicleRights(state, sess, v).edit }
  const docs = useMemo(() => visibleDocuments(state, sess), [state, sess])

  const withStatus = useMemo(() => docs.map((d) => ({ d, s: docStatus(d) })), [docs])
  const count = (s: DocStatus) => withStatus.filter((x) => x.s === s).length
  const setStatut = (s: string) => {
    setTab('tous')
    setParams(s ? { statut: s } : {}, { replace: true })
  }

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    const base = tab === 'echeances' ? withStatus.filter((x) => x.s !== 'valide') : withStatus
    return base.filter(({ d, s }) => (!statut || tab === 'echeances' || s === statut) && (!type || d.type === type) && (!t || [d.id, d.assetId, d.type, am.get(d.assetId)?.plate, am.get(d.assetId)?.model].some((v) => v?.toLowerCase().includes(t))))
  }, [withStatus, tab, statut, type, q, am])

  const days = (d: AssetDocument) => (d.expires ? Math.round((new Date(d.expires).getTime() - Date.now()) / DAY) : undefined)

  return (
    <>
      <PageHeader
        title="Documents et échéances"
        description="Cartes grises, assurances, visites techniques, contrats et états des lieux — avec alerte avant expiration. Seule l’organisation propriétaire met à jour les documents."
        actions={
          <>
            <ExportButton
              filename="documents"
              headers={['Référence', 'Document', 'Véhicule', 'Émission', 'Expiration', 'Statut']}
              rows={() => rows.map(({ d, s }) => [d.id, d.type, d.assetId, fmtDate(d.issued), fmtDate(d.expires), DOC_LABEL[s]])}
            />
            {sess.role === 'proprietaire' && (
              <Button variant="primary" icon={FilePlus2} onClick={() => setAdding(true)}>
                Ajouter un document
              </Button>
            )}
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={FileCheck2} tone="green" label="Valides" value={num(count('valide'))} onClick={() => setStatut('valide')} />
        <Kpi icon={CalendarClock} tone="orange" label="Expirent sous 30 jours" value={num(count('bientot'))} onClick={() => setStatut('bientot')} />
        <Kpi icon={FileX2} tone="red" label="Expirés" value={num(count('expire'))} onClick={() => setStatut('expire')} />
        <Kpi icon={FileWarning} tone="gray" label="Manquants" value={num(count('manquant'))} onClick={() => setStatut('manquant')} />
      </div>
      <div className="mt-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'echeances', label: 'Échéances à surveiller', count: withStatus.filter((x) => x.s !== 'valide').length },
            { id: 'tous', label: 'Tous les documents', count: docs.length },
          ]}
        />
      </div>
      <Card className="mt-4">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Véhicule, immatriculation, document…" />
          <Select value={type} onChange={(e) => setType(e.target.value)} className="sm:w-48">
            <option value="">Tous les types</option>
            {DOC_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
          {tab === 'tous' && (
            <Select value={statut} onChange={(e) => setStatut(e.target.value)} className="sm:w-44">
              <option value="">Tous les statuts</option>
              {(Object.keys(DOC_LABEL) as DocStatus[]).map((s) => (
                <option key={s} value={s}>
                  {DOC_LABEL[s]}
                </option>
              ))}
            </Select>
          )}
          <span className="tnum text-xs text-slate-500 sm:ml-auto">{rows.length} document(s)</span>
        </FilterBar>
        <DataTable
          rows={rows}
          rowKey={(x) => x.d.id}
          initialSort={{ key: 'exp', dir: 'asc' }}
          emptyText={tab === 'echeances' ? 'Aucune échéance à surveiller.' : undefined}
          columns={[
            { key: 'type', header: 'Document', sort: (x) => x.d.type, render: (x) => <span><span className="font-medium text-slate-800">{x.d.type}</span><span className="block text-xs text-slate-500">{x.d.id}</span></span> },
            { key: 'asset', header: 'Véhicule', sort: (x) => x.d.assetId, render: (x) => <AssetLink asset={am.get(x.d.assetId)} id={x.d.assetId} /> },
            { key: 'issued', header: 'Émission', sort: (x) => x.d.issued ?? '', hideOnMobile: true, render: (x) => fmtDate(x.d.issued) },
            {
              key: 'exp',
              header: 'Expiration',
              sort: (x) => (x.s === 'manquant' ? '0' : (x.d.expires ?? '9999')),
              render: (x) => {
                const n = days(x.d)
                return (
                  <span>
                    {fmtDate(x.d.expires)}
                    {n !== undefined && x.s !== 'valide' && <span className={`block text-xs ${n < 0 ? 'text-red-600' : 'text-amber-600'}`}>{n < 0 ? `depuis ${-n} j` : `dans ${n} j`}</span>}
                  </span>
                )
              },
            },
            { key: 'st', header: 'Statut', sort: (x) => x.s, render: (x) => <Badge tone={DOC_TONE[x.s]}>{DOC_LABEL[x.s]}</Badge> },
            {
              key: 'act',
              header: 'Action',
              align: 'right',
              render: (x) =>
                !canEdit(x.d.assetId) ? null : x.s === 'valide' ? (
                  <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => setRenew(x.d)}>
                    Mettre à jour
                  </Button>
                ) : (
                  <Button size="sm" icon={x.s === 'manquant' ? FilePlus2 : RefreshCw} onClick={() => setRenew(x.d)}>
                    {x.s === 'manquant' ? 'Enregistrer' : 'Renouveler'}
                  </Button>
                ),
            },
          ]}
          mobileCard={(x) => (
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-medium text-slate-900">
                  {x.d.type} · {x.d.assetId}
                </div>
                <div className="text-xs text-slate-500">Expire le {fmtDate(x.d.expires)}</div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge tone={DOC_TONE[x.s]}>{DOC_LABEL[x.s]}</Badge>
                {x.s !== 'valide' && canEdit(x.d.assetId) && (
                  <button className="text-xs font-medium text-brand-600" onClick={() => setRenew(x.d)}>
                    {x.s === 'manquant' ? 'Enregistrer' : 'Renouveler'}
                  </button>
                )}
              </div>
            </div>
          )}
        />
      </Card>

      {renew && <RenewModal doc={renew} onClose={() => setRenew(null)} />}
      {adding && <AddModal onClose={() => setAdding(false)} />}
    </>
  )
}

function RenewModal({ doc, onClose }: { doc: AssetDocument; onClose: () => void }) {
  const { renewDocument } = useStore()
  const toast = useToast()
  const validity = VALIDITY[doc.type]
  const [issued, setIssued] = useState(toInputDate(todayIso()))
  const [expires, setExpires] = useState(validity ? toInputDate(addDays(todayIso(), validity)) : '')
  const save = () => {
    if (expires && expires <= issued) return toast.error('La date d’expiration doit être postérieure à la date d’émission.')
    const r = renewDocument(doc.id, fromInputDate(issued), expires ? fromInputDate(expires) : undefined)
    if (!r.ok) return toast.error(r.message)
    toast.success(`${doc.type} de ${doc.assetId} mis à jour${expires ? ` — valide jusqu’au ${fmtDate(fromInputDate(expires))}` : ''}`)
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={doc.missing ? `Enregistrer : ${doc.type}` : `Renouveler : ${doc.type}`} subtitle={`${doc.assetId} — pièce justificative fictive`} footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save}>Enregistrer</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Date d’émission">
          <Input type="date" value={issued} onChange={(e) => setIssued(e.target.value)} />
        </Field>
        <Field label="Date d’expiration" hint={validity ? `Validité habituelle : ${validity} jours` : 'Facultative pour ce type'}>
          <Input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

function AddModal({ onClose }: { onClose: () => void }) {
  const { state, addDocument } = useStore()
  const toast = useToast()
  const [f, setF] = useState({ assetId: '', type: 'Assurance' as DocType, issued: toInputDate(todayIso()), expires: toInputDate(addDays(todayIso(), 365)) })
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  const save = () => {
    if (!f.assetId) return toast.error('Sélectionnez un véhicule.')
    if (f.expires && f.expires <= f.issued) return toast.error('La date d’expiration doit être postérieure à la date d’émission.')
    const r = addDocument({ assetId: f.assetId, type: f.type, issued: fromInputDate(f.issued), expires: f.expires ? fromInputDate(f.expires) : undefined, ownerOnly: f.type === "Facture d'achat" || f.type === 'Facture de réparation' })
    if (!r.ok) return toast.error(r.message)
    toast.success(`${f.type} ajouté à ${f.assetId}`)
    onClose()
  }
  return (
    <Modal open onClose={onClose} title="Ajouter un document" subtitle="Aucun fichier réel n’est stocké : la pièce est simulée." footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save}>Ajouter</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Véhicule" className="sm:col-span-2">
          <Select value={f.assetId} onChange={(e) => set('assetId', e.target.value)}>
            <option value="">Sélectionner un véhicule…</option>
            {visibleVehicles(state, state.session).filter((a) => a.status !== 'sorti').map((a) => (
              <option key={a.id} value={a.id}>
                {a.id} — {a.brand} {a.model}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Type de document">
          <Select
            value={f.type}
            onChange={(e) => {
              const t = e.target.value as DocType
              setF((x) => ({ ...x, type: t, expires: VALIDITY[t] ? toInputDate(addDays(fromInputDate(x.issued), VALIDITY[t]!)) : '' }))
            }}
          >
            {DOC_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </Field>
        <Field label="Date d’émission">
          <Input type="date" value={f.issued} onChange={(e) => set('issued', e.target.value)} />
        </Field>
        <Field label="Date d’expiration (facultative)">
          <Input type="date" value={f.expires} onChange={(e) => set('expires', e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
