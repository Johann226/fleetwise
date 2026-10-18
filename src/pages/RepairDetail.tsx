import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Ban, Check, ClipboardCheck, FilePen, Hammer, PackageSearch, Play, Send, Stethoscope, Undo2, Warehouse, X } from 'lucide-react'
import type { RepairOrder } from '../data/types'
import { useStore } from '../store/store'
import type { Result } from '../store/store'
import { Badge, Button, Card, CardHeader, DL, Field, Modal, PageHeader, Select, Textarea, Timeline } from '../components/ui'
import { AssetStatusBadge, Denied, ReasonModal, RepairBadge, Stat, Steps } from '../components/common'
import { AssignGarageModal, CompleteWorksForm, QuoteForm } from '../components/forms'
import { useToast } from '../components/toast'
import { fcfa, fmtDate, fmtDateTime } from '../lib/format'
import { activeAffectation, approverLabel, canApproveQuote, canManageRepair, canReceiveWorks, isGarageOf, visibleRepairs } from '../lib/access'
import { REPAIR_STEPS, SEVERITY, URGENCY, garageName, orgName, repairOverrun, repairStepIndex, userName } from '../lib/selectors'

export default function RepairDetail() {
  const { id } = useParams()
  const store = useStore()
  const { state } = store
  const toast = useToast()
  const nav = useNavigate()
  const [modal, setModal] = useState<string>()
  const sess = state.session!
  const r = visibleRepairs(state, sess).find((x) => x.id === id)
  if (!r) return <Denied text="Ce dossier n’existe pas ou n’est pas dans le périmètre du profil actif." />
  const v = state.assets.find((a) => a.id === r.assetId)!
  const act = (res: Result) => {
    toast.result(res)
    return res.ok
  }
  const garage = isGarageOf(sess, r)
  const manager = canManageRepair(state, sess, r)
  const approver = canApproveQuote(state, sess, r)
  const isOwner = sess.role === 'proprietaire' && v.ownerOrgId === sess.orgId
  const aff = activeAffectation(state, v)
  const isBenef = sess.role === 'beneficiaire' && aff?.beneficiaryOrgId === sess.orgId
  const decider = approver || isOwner || isBenef
  const over = repairOverrun(r)
  const step = repairStepIndex(r)
  const incident = state.incidents.find((i) => i.id === r.incidentId)
  const linesTotal = r.quoteLines.reduce((t, l) => t + l.qty * l.unitPrice, 0)

  const actions: ReactNode[] = []
  if (manager && r.status === 'soumis')
    actions.push(
      <Button key="a" variant="primary" icon={Warehouse} onClick={() => setModal('assign')}>
        Confier à un garage autorisé
      </Button>,
    )
  if (manager && ['soumis', 'confie', 'diagnostic', 'devis_recu', 'validation'].includes(r.status))
    actions.push(
      <Button key="c" variant="ghost" icon={Ban} onClick={() => setModal('cancel')}>
        Annuler le dossier
      </Button>,
    )
  if (garage) {
    if (r.status === 'confie')
      actions.push(
        <Button key="g1" variant="primary" icon={ClipboardCheck} onClick={() => act(store.garageReceive(r.id))}>
          Déclarer la réception du véhicule
        </Button>,
      )
    if (r.status === 'diagnostic' || r.status === 'devis_recu') {
      actions.push(
        <Button key="g2" variant={r.diagnosis ? 'secondary' : 'primary'} icon={Stethoscope} onClick={() => setModal('diag')}>
          {r.diagnosis ? 'Modifier le diagnostic' : 'Saisir le diagnostic'}
        </Button>,
      )
      if (r.diagnosis)
        actions.push(
          <Button key="g3" variant="primary" icon={Send} onClick={() => setModal('quote')}>
            {r.quoteLines.length ? 'Reprendre et soumettre le devis' : 'Préparer le devis détaillé'}
          </Button>,
        )
    }
    if (r.status === 'validation')
      actions.push(
        <Button key="g4" icon={FilePen} onClick={() => setModal('withdraw')}>
          Demander à modifier le devis
        </Button>,
      )
    if (r.status === 'approuve')
      actions.push(
        <Button key="g5" variant="primary" icon={Play} onClick={() => act(store.garageStart(r.id))}>
          Démarrer les travaux
        </Button>,
      )
    if (r.status === 'en_cours')
      actions.push(
        <Button key="g6" variant="primary" icon={Hammer} onClick={() => setModal('complete')}>
          Travaux terminés — facture
        </Button>,
        <Button key="g7" icon={PackageSearch} onClick={() => (r.waitingParts ? act(store.garageWaitingParts(r.id, false, '')) : setModal('parts'))}>
          {r.waitingParts ? 'Pièces reçues' : 'En attente de pièces'}
        </Button>,
        <Button key="g8" icon={AlertTriangle} onClick={() => setModal('issue')}>
          Signaler une difficulté
        </Button>,
      )
  }
  if (!garage && r.status === 'validation') {
    if (approver)
      actions.push(
        <Button key="d1" variant="success" icon={Check} onClick={() => act(store.approveQuote(r.id))}>
          Approuver le devis ({fcfa(r.quote ?? 0)})
        </Button>,
      )
    if (decider)
      actions.push(
        <Button key="d2" icon={FilePen} onClick={() => setModal('change')}>
          Demander une modification
        </Button>,
        <Button key="d3" variant="danger" icon={X} onClick={() => setModal('refuse')}>
          Refuser
        </Button>,
      )
  }
  if (!garage && r.status === 'reception') {
    if (over > 0 && canApproveQuote(state, sess, r, r.invoiced ?? 0))
      actions.push(
        <Button key="e1" variant="primary" icon={Check} onClick={() => act(store.approveExtra(r.id))}>
          Valider le dépassement de {fcfa(over)}
        </Button>,
      )
    if (decider)
      actions.push(
        <Button key="e2" variant="danger" icon={Undo2} onClick={() => setModal('contest')}>
          Contester la facture
        </Button>,
      )
    if (canReceiveWorks(state, sess, r))
      actions.push(
        <Button key="e3" variant="success" icon={ClipboardCheck} disabled={over > 0} onClick={() => act(store.receiveWorks(r.id))}>
          Réceptionner les travaux et clôturer
        </Button>,
      )
  }

  const info = (() => {
    if (r.status === 'validation') {
      if (garage) return 'Devis soumis : en attente de la décision du responsable du véhicule. Un garage ne peut jamais approuver son propre devis.'
      if (!approver && isBenef) return `Le montant du devis (${fcfa(r.quote ?? 0)}) dépasse votre délégation (${fcfa(aff?.delegationMax ?? 0)}) : l’approbation revient au propriétaire (${orgName(state, v.ownerOrgId)}). Vous pouvez demander une modification ou refuser.`
      return `Approbation possible par : ${approverLabel(state, r)}.`
    }
    if (r.status === 'reception' && over > 0) return `Dépassement de ${fcfa(over)} (${Math.round((over / Math.max(1, r.approved ?? 1)) * 100)} %) entre la facture et le montant approuvé. La réception et la clôture sont bloquées jusqu’à la validation complémentaire par ${approverLabel(state, r, r.invoiced)} ou la contestation de la facture.`
    if (r.status === 'reception') return `Travaux terminés. Réception par : ${aff?.receptionBy === 'beneficiaire' ? orgName(state, aff.beneficiaryOrgId) : orgName(state, v.ownerOrgId)}.`
    if (r.status === 'soumis') return 'Panne signalée : le responsable de l’organisation exploitante doit confier le dossier à un garage autorisé.'
    return undefined
  })()

  return (
    <>
      <div className="mb-3">
        <button onClick={() => nav(-1)} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft className="size-4" /> Retour
        </button>
      </div>
      <PageHeader title={`Dossier ${r.id}`} description={`${v.id} · ${v.brand} ${v.model} · ${v.plate} — ${orgName(state, r.orgId)}`} />
      <Card className="mb-4 p-4">
        {r.status === 'annule' || r.status === 'refuse' ? (
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <RepairBadge status={r.status} /> Dossier {r.status === 'annule' ? 'annulé' : 'refusé'} — l’historique reste consultable.
          </div>
        ) : (
          <Steps steps={REPAIR_STEPS} current={step} />
        )}
      </Card>
      {info && <div className={`mb-4 rounded-md px-3 py-2.5 text-sm ring-1 ring-inset ${over > 0 && r.status === 'reception' ? 'bg-red-50 text-red-800 ring-red-600/25' : 'bg-amber-50 text-amber-800 ring-amber-600/20'}`}>{info}</div>}
      {actions.length > 0 && <div className="mb-4 flex flex-wrap gap-2">{actions}</div>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Card>
            <CardHeader title="Demande" action={<RepairBadge status={r.status} />} />
            <div className="space-y-3 p-4">
              <p className="text-sm text-slate-700">{r.description}</p>
              <DL
                cols={3}
                items={[
                  ['Déclarée le', fmtDateTime(r.date)],
                  ['Par', r.declarant],
                  ['Urgence', <Badge key="u" tone={URGENCY[r.urgency][1]}>{URGENCY[r.urgency][0]}</Badge>],
                  ['Garage', garageName(state, r.garageId)],
                  ['Véhicule reçu le', fmtDate(r.receivedAt)],
                  ['Incident lié', incident ? `${incident.id} (${incident.type})` : '—'],
                ]}
              />
              {incident?.photo && <img src={incident.photo} alt="Photo jointe à la déclaration" className="h-32 rounded object-cover ring-1 ring-line" />}
            </div>
          </Card>
          {(r.diagnosis || garage) && (
            <Card>
              <CardHeader title="Diagnostic du garage" action={r.severity && <Badge tone={SEVERITY[r.severity][1]}>Gravité {SEVERITY[r.severity][0].toLowerCase()}</Badge>} />
              <p className="p-4 text-sm text-slate-700">{r.diagnosis ?? 'Diagnostic à saisir après la réception du véhicule.'}</p>
            </Card>
          )}
          {(r.quoteLines.length > 0 || r.labor > 0) && (
            <Card>
              <CardHeader title="Devis détaillé" subtitle={`Délai estimé : ${r.delayDays} jour(s)`} />
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line bg-slate-50/70 text-left text-xs text-slate-500">
                      <th className="px-4 py-2 font-medium">Réf.</th>
                      <th className="px-4 py-2 font-medium">Désignation</th>
                      <th className="px-4 py-2 text-right font-medium">Qté</th>
                      <th className="px-4 py-2 text-right font-medium">Prix unitaire</th>
                      <th className="px-4 py-2 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.quoteLines.map((l, i) => (
                      <tr key={i} className="border-b border-line/70">
                        <td className="px-4 py-2 font-mono text-xs text-slate-500">{l.ref || '—'}</td>
                        <td className="px-4 py-2 text-slate-700">{l.label}</td>
                        <td className="tnum px-4 py-2 text-right">{l.qty}</td>
                        <td className="tnum px-4 py-2 text-right">{fcfa(l.unitPrice)}</td>
                        <td className="tnum px-4 py-2 text-right">{fcfa(l.qty * l.unitPrice)}</td>
                      </tr>
                    ))}
                    <tr className="border-b border-line/70">
                      <td />
                      <td className="px-4 py-2 text-slate-700">Main-d’œuvre</td>
                      <td colSpan={2} />
                      <td className="tnum px-4 py-2 text-right">{fcfa(r.labor)}</td>
                    </tr>
                    <tr>
                      <td />
                      <td className="px-4 py-2 font-semibold text-slate-900">Total du devis</td>
                      <td colSpan={2} />
                      <td className="tnum px-4 py-2 text-right font-semibold text-slate-900">{fcfa(linesTotal + r.labor)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Card>
          )}
          {(r.workDone || r.garageNote || r.usedParts.length > 0) && (
            <Card>
              <CardHeader title="Travaux" subtitle={r.waitingParts ? 'En attente de pièces' : undefined} />
              <div className="space-y-3 p-4 text-sm">
                {r.garageNote && <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-800">Note du garage : {r.garageNote}</p>}
                {r.workDone && <p className="text-slate-700">{r.workDone}</p>}
                {r.usedParts.length > 0 && <p className="text-xs text-slate-500">Pièces utilisées : {r.usedParts.map((p) => `${p.label} × ${p.qty}`).join(', ')}</p>}
                {r.invoiceRef && (
                  <p className="text-xs text-slate-500">
                    Facture {r.invoiceRef} — {fcfa(r.invoiced ?? 0)}
                  </p>
                )}
                {r.invoiceFile && <img src={r.invoiceFile} alt="Justificatif de la facture" className="h-32 rounded object-cover ring-1 ring-line" />}
              </div>
            </Card>
          )}
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader title="Montants" subtitle="Devis, approbation et facture" />
            <div className="grid grid-cols-2 gap-2 p-4">
              <Stat label="Devis soumis" value={r.quote !== undefined ? fcfa(r.quote) : '—'} />
              <Stat label="Montant approuvé" value={r.approved !== undefined ? fcfa(r.approved) : '—'} tone={r.approved !== undefined ? 'green' : undefined} />
              <Stat label="Facturé" value={r.invoiced !== undefined ? fcfa(r.invoiced) : '—'} />
              <Stat label="Écart facture / approuvé" value={r.invoiced !== undefined && r.approved !== undefined ? fcfa(r.invoiced - r.approved) : '—'} tone={over > 0 ? 'red' : r.invoiced !== undefined ? 'green' : undefined} />
            </div>
            {r.approvedBy && <p className="px-4 pb-4 text-xs text-slate-500">Approuvé par {userName(state, r.approvedBy)}</p>}
          </Card>
          <Card>
            <CardHeader title="Véhicule" />
            <div className="space-y-2 p-4 text-sm">
              <Link to={`/parc/${v.id}`} className="font-medium text-brand-600 hover:underline">
                {v.id} · {v.brand} {v.model}
              </Link>
              <div className="flex items-center gap-2">
                <AssetStatusBadge status={v.status} />
                <span className="text-xs text-slate-500">{v.plate}</span>
              </div>
              <div className="text-xs text-slate-500">
                Propriétaire : {orgName(state, v.ownerOrgId)}
                {v.holderOrgId && ` · exploité par ${orgName(state, v.holderOrgId)}`}
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader title="Historique du dossier" subtitle="Horodaté, non modifiable" />
            <div className="p-4">
              <Timeline items={[...r.history].reverse().map((h) => ({ date: fmtDateTime(h.date), label: h.label, by: h.by }))} />
            </div>
          </Card>
        </div>
      </div>

      {modal === 'assign' && <AssignGarageModal open onClose={() => setModal(undefined)} repair={r} />}
      {modal === 'quote' && <QuoteForm open onClose={() => setModal(undefined)} repair={r} />}
      {modal === 'complete' && <CompleteWorksForm open onClose={() => setModal(undefined)} repair={r} />}
      {modal === 'diag' && <DiagnosisModal repair={r} onClose={() => setModal(undefined)} onSave={(d, s) => act(store.garageDiagnose(r.id, d, s))} />}
      <ReasonModal open={modal === 'cancel'} onClose={() => setModal(undefined)} title={`Annuler ${r.id}`} label="Motif" danger confirmLabel="Annuler le dossier" onConfirm={(x) => act(store.cancelRepair(r.id, x))} />
      <ReasonModal open={modal === 'withdraw'} onClose={() => setModal(undefined)} title="Reprendre le devis" label="Motif de la modification" optional confirmLabel="Reprendre le devis" onConfirm={(x) => act(store.garageWithdrawQuote(r.id, x))} />
      <ReasonModal open={modal === 'change'} onClose={() => setModal(undefined)} title="Demander une modification du devis" label="Modifications attendues" confirmLabel="Transmettre au garage" onConfirm={(x) => act(store.refuseQuote(r.id, x, true))} />
      <ReasonModal open={modal === 'refuse'} onClose={() => setModal(undefined)} title="Refuser le devis" label="Motif du refus" danger confirmLabel="Refuser" onConfirm={(x) => act(store.refuseQuote(r.id, x, false))} />
      <ReasonModal open={modal === 'contest'} onClose={() => setModal(undefined)} title="Contester la facture" intro="Le dossier repasse en travaux : le garage doit corriger la facture ou la justifier." label="Motif de la contestation" danger confirmLabel="Contester" onConfirm={(x) => act(store.contestInvoice(r.id, x))} />
      <ReasonModal open={modal === 'parts'} onClose={() => setModal(undefined)} title="En attente de pièces" label="Pièces attendues, délai" confirmLabel="Enregistrer" onConfirm={(x) => act(store.garageWaitingParts(r.id, true, x))} />
      <ReasonModal open={modal === 'issue'} onClose={() => setModal(undefined)} title="Signaler une difficulté ou un dépassement prévisible" label="Description" confirmLabel="Transmettre" onConfirm={(x) => act(store.garageReportIssue(r.id, x))} />
    </>
  )
}

function DiagnosisModal({ repair, onClose, onSave }: { repair: RepairOrder; onClose: () => void; onSave: (d: string, s: NonNullable<RepairOrder['severity']>) => boolean }) {
  const [d, setD] = useState(repair.diagnosis ?? '')
  const [s, setS] = useState<NonNullable<RepairOrder['severity']>>(repair.severity ?? 'moderee')
  return (
    <Modal
      open
      onClose={onClose}
      title={`Diagnostic — ${repair.id}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" onClick={() => onSave(d, s) && onClose()}>
            Enregistrer le diagnostic
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Pannes constatées *">
          <Textarea value={d} onChange={(e) => setD(e.target.value)} placeholder="Ex. plaquettes avant usées à 90 %, disques voilés" />
        </Field>
        <Field label="Gravité">
          <Select value={s} onChange={(e) => setS(e.target.value as NonNullable<RepairOrder['severity']>)}>
            <option value="mineure">Mineure</option>
            <option value="moderee">Modérée</option>
            <option value="grave">Grave</option>
          </Select>
        </Field>
      </div>
    </Modal>
  )
}
