import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Ban, Check, ClipboardCheck, FilePen, Hammer, PackageSearch, Play, PlusCircle, Send, Stethoscope, Undo2, Warehouse, X } from 'lucide-react'
import type { RepairOrder } from '../data/types'
import { useStore } from '../store/store'
import type { Result } from '../store/store'
import { Badge, Button, Card, CardHeader, DL, Field, Modal, PageHeader, Select, Textarea, Timeline } from '../components/ui'
import { AssetStatusBadge, ConfirmModal, Denied, ReasonModal, RepairBadge, Stat, Steps } from '../components/common'
import { NextAction } from '../components/tasks'
import { AssignGarageModal, CompleteWorksForm, QuoteForm, SupplementForm } from '../components/forms'
import { useToast } from '../components/toast'
import { fcfa, fmtDate, fmtDateTime } from '../lib/format'
import { activeAffectation, canApproveQuote, canManageRepair, canReceiveWorks, isGarageOf, visibleRepairs } from '../lib/access'
import { REPAIR_STEPS, SEVERITY, URGENCY, garageName, orgName, repairStepIndex, userName } from '../lib/selectors'
import { authorizedSupplements, costOrgId, eligibleReceivers, pendingSupplement, repairApprovers, repairNextStep } from '../lib/workflow'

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
  const sup = pendingSupplement(r)
  const supTotal = sup ? (r.approved ?? 0) + sup.amount : 0
  const canDecideSup = !!sup && canApproveQuote(state, sess, r, supTotal)
  const step = repairStepIndex(r)
  const receiver = canReceiveWorks(state, sess, r)
  const selfApproved = repairApprovers(r).includes(sess.userId)
  const payer = costOrgId(state, r)
  const next = repairNextStep(state, r)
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
        <Button key="g6" variant="primary" icon={Hammer} disabled={!!sup} onClick={() => setModal('complete')}>
          Travaux terminés — facture
        </Button>,
        <Button key="g9" icon={PlusCircle} disabled={!!sup} onClick={() => setModal('supplement')}>
          Demander un supplément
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
        <Button key="d1" variant="success" icon={Check} onClick={() => setModal('approve')}>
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
  if (!garage && sup && r.status === 'en_cours') {
    if (canDecideSup)
      actions.push(
        <Button key="s1" variant="success" icon={Check} onClick={() => setModal('supOk')}>
          Autoriser le supplément ({fcfa(sup.amount)})
        </Button>,
      )
    if (canDecideSup || isOwner || (isBenef && canApproveQuote(state, sess, r, 0)))
      actions.push(
        <Button key="s2" variant="danger" icon={X} onClick={() => setModal('supKo')}>
          Refuser le supplément
        </Button>,
      )
  }
  if (!garage && r.status === 'reception') {
    if (decider)
      actions.push(
        <Button key="e2" variant="danger" icon={Undo2} onClick={() => setModal('contest')}>
          Contester la facture
        </Button>,
      )
    if (receiver && !selfApproved)
      actions.push(
        <Button key="e3" variant="success" icon={ClipboardCheck} onClick={() => setModal('receive')}>
          Réceptionner les travaux et clôturer
        </Button>,
      )
  }

  const info = (() => {
    if (r.status === 'validation') {
      if (garage) return 'Devis soumis : en attente de la décision du responsable du véhicule. Un garage ne peut jamais approuver son propre devis.'
      if (!approver && isBenef) return `Le montant du devis (${fcfa(r.quote ?? 0)}) dépasse votre délégation (${fcfa(aff?.delegationMax ?? 0)}) : l’approbation revient au propriétaire (${orgName(state, v.ownerOrgId)}). Vous pouvez demander une modification ou refuser.`
      return undefined
    }
    if (sup && r.status === 'en_cours') {
      if (garage) return `Supplément de ${fcfa(sup.amount)} en attente de décision : ne réalisez pas ces travaux avant l’accord. Vous pourrez ensuite terminer et facturer.`
      if (!canDecideSup && isBenef) return `Le nouveau total (${fcfa(supTotal)}) dépasse votre délégation (${fcfa(aff?.delegationMax ?? 0)}) : l’autorisation revient au propriétaire (${orgName(state, v.ownerOrgId)}).`
    }
    if (r.status === 'reception' && receiver && selfApproved) {
      const others = eligibleReceivers(state, r).map((u) => u.name)
      return `Séparation des tâches : vous avez autorisé la dépense de ce dossier, vous ne pouvez donc pas attester le service fait. ${others.length ? `Réception par : ${others.join(', ')}.` : ''}`
    }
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
      <NextAction step={next} actions={actions} info={info} closed={r.status === 'cloture' ? `Dossier clôturé — travaux réceptionnés par ${userName(state, r.receivedBy) !== '—' ? userName(state, r.receivedBy) : 'le responsable'}, dépense imputée à ${orgName(state, payer)}.` : r.status === 'annule' || r.status === 'refuse' ? 'Dossier terminé sans travaux.' : undefined} />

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
          {r.supplements.length > 0 && (
            <Card>
              <CardHeader title="Suppléments (avenants au devis)" subtitle="Demandés et décidés avant la réalisation des travaux supplémentaires" />
              <ul className="divide-y divide-line">
                {r.supplements.map((x) => (
                  <li key={x.id} className="space-y-1 px-4 py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-800">{x.id}</span>
                      <Badge tone={x.status === 'autorise' ? 'green' : x.status === 'refuse' ? 'red' : 'orange'}>{x.status === 'autorise' ? 'Autorisé' : x.status === 'refuse' ? 'Refusé' : 'En attente de décision'}</Badge>
                      <span className="tnum ml-auto font-semibold text-slate-900">{fcfa(x.amount)}</span>
                    </div>
                    <p className="text-slate-700">{x.reason}</p>
                    <p className="text-xs text-slate-500">{x.lines.map((l) => `${l.label} × ${l.qty} (${fcfa(l.qty * l.unitPrice)})`).join(' · ')}</p>
                    <p className="text-xs text-slate-500">
                      Demandé le {fmtDateTime(x.requestedAt)}
                      {x.decidedBy && ` · ${x.status === 'autorise' ? 'autorisé' : 'refusé'} par ${userName(state, x.decidedBy)} le ${fmtDateTime(x.decidedAt)}`}
                      {x.decisionReason && ` — « ${x.decisionReason} »`}
                    </p>
                  </li>
                ))}
              </ul>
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
              <Stat label="Devis initial" value={r.quote !== undefined ? fcfa(r.quote) : '—'} />
              <Stat label="Suppléments autorisés" value={authorizedSupplements(r) ? fcfa(authorizedSupplements(r)) : '—'} tone={sup ? 'orange' : undefined} />
              <Stat label="Total autorisé" value={r.approved !== undefined ? fcfa(r.approved) : '—'} tone={r.approved !== undefined ? 'green' : undefined} />
              <Stat label="Facturé" value={r.invoiced !== undefined ? fcfa(r.invoiced) : '—'} />
            </div>
            <dl className="space-y-1 border-t border-line px-4 py-3 text-xs text-slate-600">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Demandé par</dt>
                <dd>{r.declarant} ({orgName(state, r.orgId)})</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Devis approuvé par</dt>
                <dd>{userName(state, r.approvedBy)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Service fait attesté par</dt>
                <dd>{r.receivedBy ? userName(state, r.receivedBy) : 'à venir (autre personne que l’approbateur)'}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Dépense imputée à</dt>
                <dd className="font-medium">{orgName(state, payer)}{aff ? ` (prévu par ${aff.id})` : ''}</dd>
              </div>
            </dl>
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
      {modal === 'supplement' && <SupplementForm open onClose={() => setModal(undefined)} repair={r} />}
      <ConfirmModal open={modal === 'approve'} onClose={() => setModal(undefined)} onConfirm={() => act(store.approveQuote(r.id))} title={`Approuver le devis de ${fcfa(r.quote ?? 0)}`} confirmLabel={`Approuver ${fcfa(r.quote ?? 0)}`}>
        <ul className="space-y-1">
          <li>Garage : {garageName(state, r.garageId)} · délai annoncé {r.delayDays} jour(s)</li>
          <li>
            Pièces {fcfa(linesTotal)} ({r.quoteLines.length} ligne{r.quoteLines.length > 1 ? 's' : ''}) + main-d’œuvre {fcfa(r.labor)} = <strong>{fcfa(r.quote ?? 0)}</strong>
          </li>
          {isBenef && aff && <li>Dans votre délégation de {fcfa(aff.delegationMax)}.</li>}
          <li>Dépense imputée à {orgName(state, payer)} à la réception des travaux.</li>
        </ul>
        <p className="mt-2 text-slate-500">Le garage pourra démarrer les travaux. Vous ne pourrez pas ensuite réceptionner vous-même ces travaux (séparation des tâches).</p>
      </ConfirmModal>
      <ConfirmModal open={modal === 'supOk'} onClose={() => setModal(undefined)} onConfirm={() => act(store.decideSupplement(r.id, true, ''))} title={`Autoriser un supplément de ${fcfa(sup?.amount ?? 0)}`} confirmLabel="Autoriser le supplément">
        <p>« {sup?.reason} »</p>
        <p className="mt-2">
          Montant autorisé {fcfa(r.approved ?? 0)} + supplément {fcfa(sup?.amount ?? 0)} = <strong>nouveau total {fcfa(supTotal)}</strong>.
        </p>
      </ConfirmModal>
      <ReasonModal open={modal === 'supKo'} onClose={() => setModal(undefined)} title="Refuser le supplément" intro="Le garage termine uniquement les travaux du devis approuvé." label="Motif du refus" danger confirmLabel="Refuser" onConfirm={(x) => act(store.decideSupplement(r.id, false, x))} />
      <ConfirmModal open={modal === 'receive'} onClose={() => setModal(undefined)} onConfirm={() => act(store.receiveWorks(r.id))} title="Réceptionner les travaux (service fait)" confirmLabel="Réceptionner et clôturer">
        <ul className="space-y-1">
          <li>Facture {r.invoiceRef} : {fcfa(r.invoiced ?? 0)} pour un montant autorisé de {fcfa(r.approved ?? 0)}.</li>
          <li>Travaux déclarés : {r.workDone}</li>
          <li>La dépense sera imputée à {orgName(state, payer)}.</li>
        </ul>
        <p className="mt-2 text-slate-500">Vérifiez le véhicule avant de confirmer. Le dossier sera clôturé et le véhicule remis en service s’il n’est plus bloqué.</p>
      </ConfirmModal>
      {modal === 'diag' && <DiagnosisModal repair={r} onClose={() => setModal(undefined)} onSave={(d, s) => act(store.garageDiagnose(r.id, d, s))} />}
      <ReasonModal open={modal === 'cancel'} onClose={() => setModal(undefined)} title={`Annuler ${r.id}`} label="Motif" danger confirmLabel="Annuler le dossier" onConfirm={(x) => act(store.cancelRepair(r.id, x))} />
      <ReasonModal open={modal === 'withdraw'} onClose={() => setModal(undefined)} title="Reprendre le devis" label="Motif de la modification" optional confirmLabel="Reprendre le devis" onConfirm={(x) => act(store.garageWithdrawQuote(r.id, x))} />
      <ReasonModal open={modal === 'change'} onClose={() => setModal(undefined)} title="Demander une modification du devis" label="Modifications attendues" confirmLabel="Transmettre au garage" onConfirm={(x) => act(store.refuseQuote(r.id, x, true))} />
      <ReasonModal open={modal === 'refuse'} onClose={() => setModal(undefined)} title="Refuser le devis" label="Motif du refus" danger confirmLabel="Refuser" onConfirm={(x) => act(store.refuseQuote(r.id, x, false))} />
      <ReasonModal open={modal === 'contest'} onClose={() => setModal(undefined)} title="Contester la facture" intro="Le dossier repasse en travaux : le garage doit corriger la facture ou la justifier." label="Motif de la contestation" danger confirmLabel="Contester" onConfirm={(x) => act(store.contestInvoice(r.id, x))} />
      <ReasonModal open={modal === 'parts'} onClose={() => setModal(undefined)} title="En attente de pièces" label="Pièces attendues, délai" confirmLabel="Enregistrer" onConfirm={(x) => act(store.garageWaitingParts(r.id, true, x))} />
      <ReasonModal open={modal === 'issue'} onClose={() => setModal(undefined)} title="Signaler une difficulté" intro="Pour des travaux non prévus, utilisez plutôt « Demander un supplément » : ils doivent être autorisés avant d’être réalisés." label="Description" confirmLabel="Transmettre" onConfirm={(x) => act(store.garageReportIssue(r.id, x))} />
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
