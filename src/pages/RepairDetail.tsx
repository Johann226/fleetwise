import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { clsx } from 'clsx'
import { AlertTriangle, ArrowLeft, Ban, Camera, Check, CheckCircle2, ClipboardCheck, FileSignature, Hammer, Lock, MessageSquareWarning, PackageCheck, Play, Plus, Send, Stethoscope, Trash2, Warehouse } from 'lucide-react'
import type { RepairOrder } from '../data/types'
import { useStore } from '../store/store'
import { useToast } from '../components/toast'
import { AssetThumb, Badge, Button, Card, CardHeader, DL, Empty, Field, Input, Modal, Select, Textarea, Timeline } from '../components/ui'
import { AssetStatusBadge, RepairBadge, Stat } from '../components/common'
import { fcfa, fmtDate, num1 } from '../lib/format'
import { REPAIR_FLOW, REPAIR_LABEL, URGENCY, assetLabel, assetPath, repairOverrun } from '../lib/selectors'

type ModalKind = 'diagnose' | 'garage' | 'quote' | 'refuse' | 'change' | 'complete' | null

export default function RepairDetail() {
  const { id } = useParams()
  return <RepairView key={id} id={id ?? ''} />
}

function RepairView({ id }: { id: string }) {
  const { state, repairAction } = useStore()
  const toast = useToast()
  const [modal, setModal] = useState<ModalKind>(null)
  const r = state.repairs.find((x) => x.id === id)

  if (!r) {
    return (
      <div className="py-10 text-center">
        <Empty title="Ordre introuvable" text={`L’ordre ${id} n’existe pas dans ce jeu de données.`} />
        <Link to="/reparations" className="text-sm font-medium text-brand-600 hover:underline">
          Retour aux ordres de réparation
        </Link>
      </div>
    )
  }

  const a = state.assets.find((x) => x.id === r.assetId)
  const garage = state.garages.find((g) => g.id === r.garageId)
  const overrun = repairOverrun(r)
  const base = r.approved ?? r.quote ?? r.estimate
  const gap = r.invoiced !== undefined ? r.invoiced - base : r.quote !== undefined ? r.quote - r.estimate : 0
  const gapPct = r.invoiced !== undefined ? (gap / Math.max(1, base)) * 100 : r.quote !== undefined ? (gap / Math.max(1, r.estimate)) * 100 : 0
  const partsCost = r.parts.reduce((t, p) => t + (state.parts.find((x) => x.id === p.partId)?.unitPrice ?? 0) * p.qty, 0)
  const run = (action: Parameters<typeof repairAction>[1]) => toast.result(repairAction(r.id, action))
  const stepIndex = r.status === 'refuse' ? -1 : REPAIR_FLOW.indexOf(r.status)
  const incident = state.incidents.find((i) => i.repairId === r.id)

  const actions = (() => {
    switch (r.status) {
      case 'brouillon':
        return <Button variant="primary" icon={Send} onClick={() => run({ type: 'submit' })}>Soumettre l’ordre</Button>
      case 'soumis':
        return (
          <>
            <Button icon={Warehouse} onClick={() => setModal('garage')}>{garage ? 'Changer de garage' : 'Attribuer un garage'}</Button>
            <Button variant="primary" icon={Stethoscope} onClick={() => setModal('diagnose')}>Prise en charge pour diagnostic</Button>
          </>
        )
      case 'diagnostic':
      case 'devis_recu':
        return (
          <>
            <Button icon={Warehouse} onClick={() => setModal('garage')}>{garage ? 'Changer de garage' : 'Attribuer un garage'}</Button>
            <Button variant="primary" icon={FileSignature} onClick={() => setModal('quote')}>{r.status === 'devis_recu' ? 'Saisir le devis révisé' : 'Saisir le devis du garage'}</Button>
          </>
        )
      case 'validation':
        return (
          <>
            <Button variant="danger" icon={Ban} onClick={() => setModal('refuse')}>Refuser</Button>
            <Button icon={MessageSquareWarning} onClick={() => setModal('change')}>Demander une modification</Button>
            <Button variant="success" icon={Check} onClick={() => run({ type: 'approve' })}>Approuver le devis</Button>
          </>
        )
      case 'approuve':
        return <Button variant="primary" icon={Play} onClick={() => run({ type: 'start' })}>Démarrer la réparation</Button>
      case 'en_cours':
        return <Button variant="primary" icon={Hammer} onClick={() => setModal('complete')}>Enregistrer les travaux réalisés</Button>
      case 'reception':
      case 'termine':
        return (
          <>
            {overrun > 0 && !r.extraRequested && <Button variant="danger" icon={AlertTriangle} onClick={() => run({ type: 'requestExtra' })}>Demander une validation complémentaire</Button>}
            {overrun > 0 && r.extraRequested && <Button variant="success" icon={Check} onClick={() => run({ type: 'approveExtra' })}>Approuver l’écart</Button>}
            {r.status === 'reception' ? (
              <Button variant="primary" icon={PackageCheck} onClick={() => run({ type: 'accept' })}>Valider la réception</Button>
            ) : (
              <Button variant="primary" icon={Lock} disabled={overrun > 0} title={overrun > 0 ? 'L’écart doit être approuvé avant la clôture' : undefined} onClick={() => run({ type: 'close' })}>
                Clôturer l’ordre
              </Button>
            )}
          </>
        )
      default:
        return null
    }
  })()

  return (
    <>
      <Link to="/reparations" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Ordres de réparation
      </Link>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold text-slate-900">Ordre {r.id}</h1>
            <RepairBadge status={r.status} />
            <Badge tone={URGENCY[r.urgency][1]} dot={false}>Urgence {URGENCY[r.urgency][0].toLowerCase()}</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">{r.description}</p>
        </div>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>

      {/* Workflow */}
      <Card className="mb-4 overflow-x-auto">
        {r.status === 'refuse' ? (
          <div className="flex items-center gap-2 px-4 py-3 text-sm text-red-700">
            <Ban className="size-4" /> Ordre refusé ou annulé — aucune dépense n’est engagée.
          </div>
        ) : (
          <ol className="flex min-w-[900px] items-center gap-0 px-4 py-3">
            {REPAIR_FLOW.map((s, i) => (
              <li key={s} className="flex flex-1 items-center">
                <div className="flex flex-col items-center gap-1 text-center">
                  <span className={clsx('grid size-6 place-items-center rounded-full text-[11px] font-semibold', i < stepIndex ? 'bg-emerald-500 text-white' : i === stepIndex ? 'bg-ink-900 text-white ring-4 ring-brand-100' : 'bg-slate-100 text-slate-400')}>{i < stepIndex ? <Check className="size-3.5" /> : i + 1}</span>
                  <span className={clsx('max-w-20 text-[10.5px] leading-tight', i === stepIndex ? 'font-semibold text-slate-900' : 'text-slate-500')}>{REPAIR_LABEL[s]}</span>
                </div>
                {i < REPAIR_FLOW.length - 1 && <span className={clsx('mx-1 mb-5 h-0.5 flex-1', i < stepIndex ? 'bg-emerald-400' : 'bg-slate-200')} />}
              </li>
            ))}
          </ol>
        )}
      </Card>

      {overrun > 0 && (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div>
            <div className="font-semibold">Facture supérieure au montant approuvé : +{fcfa(overrun)} ({num1((overrun / Math.max(1, r.approved ?? 1)) * 100)} %)</div>
            <div className="text-red-700">
              {r.extraRequested ? 'Une validation complémentaire a été demandée. L’ordre ne peut pas être clôturé tant que l’écart n’est pas approuvé.' : 'Demandez une validation complémentaire avant de clôturer l’ordre.'}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader title="Contrôle du coût" subtitle="Estimé → devis → approuvé → facturé" />
            <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-4">
              <Stat label="Coût estimé" value={fcfa(r.estimate)} />
              <Stat label="Devis" value={r.quote !== undefined ? fcfa(r.quote) : '—'} />
              <Stat label="Approuvé" value={r.approved !== undefined ? fcfa(r.approved) : '—'} tone={r.approved !== undefined ? 'green' : undefined} />
              <Stat label="Facturé" value={r.invoiced !== undefined ? fcfa(r.invoiced) : '—'} tone={overrun > 0 ? 'red' : undefined} />
              <div className="col-span-2 sm:col-span-4">
                <Stat label={r.invoiced !== undefined ? 'Écart facturé / approuvé' : 'Écart devis / estimé'} value={gap ? `${gap > 0 ? '+' : ''}${fcfa(gap)} (${gapPct > 0 ? '+' : ''}${num1(gapPct)} %)` : '—'} tone={gap > 0 ? (r.invoiced !== undefined ? 'red' : 'orange') : gap < 0 ? 'green' : undefined} />
              </div>
            </div>
            <div className="border-t border-line px-4 py-3">
              <DL
                cols={3}
                items={[
                  ['Main-d’œuvre', fcfa(r.labor)],
                  ['Pièces (prix catalogue)', fcfa(partsCost)],
                  ['Délai estimé', `${r.delayDays} jour${r.delayDays > 1 ? 's' : ''}`],
                ]}
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Pièces prévues" subtitle={r.status === 'approuve' ? 'Elles seront sorties du stock au démarrage de la réparation' : ['en_cours', 'reception', 'termine', 'cloture'].includes(r.status) ? 'Pièces sorties du stock' : 'Réservation indicative'} />
            {r.parts.length ? (
              <ul className="divide-y divide-line">
                {r.parts.map((p) => {
                  const part = state.parts.find((x) => x.id === p.partId)
                  const short = part && part.qty < p.qty && ['validation', 'approuve'].includes(r.status)
                  return (
                    <li key={p.partId} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-slate-800">{part?.name ?? p.partId}</span>
                        <span className="block text-xs text-slate-500">
                          {part?.ref} · {part?.qty ?? 0} en stock ({part?.depot})
                        </span>
                      </span>
                      {short && <Badge tone="red">Stock insuffisant</Badge>}
                      <span className="tnum text-slate-600">× {p.qty}</span>
                      <span className="tnum w-28 text-right font-medium">{fcfa((part?.unitPrice ?? 0) * p.qty)}</span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <Empty title="Aucune pièce du stock" text="La réparation ne mobilise pas de pièce gérée en stock." />
            )}
          </Card>

          <Card>
            <CardHeader title="Historique de l’ordre" subtitle="Chaque décision est tracée" />
            <div className="p-4">
              <Timeline items={[...r.history].reverse().map((h) => ({ date: fmtDate(h.date), label: h.label, by: h.by }))} />
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Actif concerné" />
            {a ? (
              <Link to={assetPath(a)} className="flex items-center gap-3 p-4 hover:bg-slate-50">
                <AssetThumb hue={a.hue} kind={a.kind} category={a.category} photo={a.photo} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-slate-900">{a.id}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {assetLabel(a)} · {a.plate ?? a.category}
                  </span>
                </span>
                <AssetStatusBadge status={a.status} />
              </Link>
            ) : (
              <div className="p-4 text-sm text-slate-500">{r.assetId}</div>
            )}
          </Card>
          <Card>
            <CardHeader title="Informations" />
            <div className="p-4">
              <DL
                items={[
                  ['Date de déclaration', fmtDate(r.date)],
                  ['Déclarant', r.declarant],
                  ['Garage', garage ? <Link to={`/garages?id=${garage.id}`} className="text-brand-600 hover:underline">{garage.name}</Link> : 'À déterminer'],
                  ['Téléphone (fictif)', garage?.phone ?? '—'],
                  ['Urgence', URGENCY[r.urgency][0]],
                  ['Incident lié', incident ? <Link to={`/incidents?id=${incident.id}`} className="text-brand-600 hover:underline">{incident.id}</Link> : '—'],
                ]}
              />
            </div>
          </Card>
          <Card>
            <CardHeader title="Photos illustratives" subtitle="Aucune photo réelle — illustrations de démonstration" />
            <div className="grid grid-cols-3 gap-2 p-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="grid aspect-square place-items-center rounded-md bg-slate-100 text-slate-400" style={{ background: `hsl(${(a?.hue ?? 200) + i * 25} 20% 92%)` }}>
                  <Camera className="size-5" />
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {modal === 'diagnose' && <DiagnoseModal r={r} onClose={() => setModal(null)} />}
      {modal === 'garage' && <GarageModal r={r} onClose={() => setModal(null)} />}
      {modal === 'quote' && <QuoteModal r={r} onClose={() => setModal(null)} />}
      {(modal === 'refuse' || modal === 'change') && <ReasonModal r={r} kind={modal} onClose={() => setModal(null)} />}
      {modal === 'complete' && <CompleteModal r={r} onClose={() => setModal(null)} />}
    </>
  )
}

function DiagnoseModal({ r, onClose }: { r: RepairOrder; onClose: () => void }) {
  const { repairAction } = useStore()
  const toast = useToast()
  const [note, setNote] = useState('')
  return (
    <Modal open onClose={onClose} title="Prise en charge pour diagnostic" subtitle={r.id} footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={() => { toast.result(repairAction(r.id, { type: 'diagnose', note: note.trim() || undefined })); onClose() }}>Confirmer</Button></>}>
      <Field label="Observation (facultative)">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. véhicule déposé au garage, diagnostic électronique prévu demain" />
      </Field>
    </Modal>
  )
}

function GarageModal({ r, onClose }: { r: RepairOrder; onClose: () => void }) {
  const { state, assignGarage } = useStore()
  const toast = useToast()
  const a = state.assets.find((x) => x.id === r.assetId)
  const [g, setG] = useState(r.garageId ?? '')
  const sorted = [...state.garages].sort((x, y) => Number(y.categories.includes(a?.category ?? '')) - Number(x.categories.includes(a?.category ?? '')))
  return (
    <Modal
      open
      onClose={onClose}
      title="Attribuer l’ordre à un garage"
      subtitle="Aucun message n’est réellement envoyé au prestataire."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Annuler</Button>
          <Button variant="primary" onClick={() => { if (!g) return toast.error('Choisissez un garage.'); assignGarage(r.id, g); toast.success(`Ordre attribué à ${state.garages.find((x) => x.id === g)?.name}`); onClose() }}>Attribuer</Button>
        </>
      }
    >
      <div className="space-y-2">
        {sorted.map((x) => (
          <label key={x.id} className={clsx('flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 text-sm', g === x.id ? 'border-brand-500 bg-brand-50' : 'border-line hover:bg-slate-50')}>
            <input type="radio" checked={g === x.id} onChange={() => setG(x.id)} />
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-slate-800">{x.name}</span>
              <span className="block truncate text-xs text-slate-500">
                {x.location} · {x.specialties.join(', ')}
              </span>
            </span>
            {x.categories.includes(a?.category ?? '') ? <Badge tone="green">Compatible</Badge> : <Badge>Hors spécialité</Badge>}
            {!x.validated && <Badge tone="orange">Non agréé</Badge>}
          </label>
        ))}
      </div>
    </Modal>
  )
}

function QuoteModal({ r, onClose }: { r: RepairOrder; onClose: () => void }) {
  const { state, repairAction } = useStore()
  const toast = useToast()
  const [garageId, setGarageId] = useState(r.garageId ?? '')
  const [labor, setLabor] = useState(String(r.labor || ''))
  const [delay, setDelay] = useState(String(r.delayDays))
  const [lines, setLines] = useState(r.parts.map((p) => ({ partId: p.partId, qty: String(p.qty) })))
  const partsTotal = lines.reduce((t, l) => t + (state.parts.find((p) => p.id === l.partId)?.unitPrice ?? 0) * (Number(l.qty) || 0), 0)
  const suggested = partsTotal + (Number(labor) || 0)
  const [quote, setQuote] = useState(r.quote ? String(r.quote) : '')
  const save = () => {
    const total = Number(quote) || suggested
    if (!garageId) return toast.error('Indiquez le garage qui a émis le devis.')
    if (total <= 0) return toast.error('Le montant du devis doit être supérieur à zéro.')
    const parts = lines.filter((l) => l.partId).map((l) => ({ partId: l.partId, qty: Math.max(1, Number(l.qty) || 1) }))
    toast.result(repairAction(r.id, { type: 'quote', quote: total, labor: Number(labor) || 0, parts, garageId, delayDays: Number(delay) || undefined }))
    onClose()
  }
  return (
    <Modal open wide onClose={onClose} title="Saisir le devis du garage" subtitle={`${r.id} — estimation initiale ${fcfa(r.estimate)}`} footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save}>Enregistrer et soumettre à validation</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Garage" className="sm:col-span-3">
          <Select value={garageId} onChange={(e) => setGarageId(e.target.value)}>
            <option value="">Sélectionner…</option>
            {state.garages.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </Select>
        </Field>
        <div className="space-y-2 sm:col-span-3">
          <div className="text-xs font-medium text-slate-600">Pièces</div>
          {lines.map((l, i) => (
            <div key={i} className="flex gap-2">
              <Select value={l.partId} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, partId: e.target.value } : x)))}>
                <option value="">Choisir une pièce…</option>
                {state.parts.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} — {fcfa(p.unitPrice)} ({p.qty} en stock)</option>
                ))}
              </Select>
              <Input type="number" min={1} value={l.qty} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} className="w-20" />
              <Button variant="ghost" icon={Trash2} onClick={() => setLines(lines.filter((_, j) => j !== i))} aria-label="Retirer" />
            </div>
          ))}
          <Button size="sm" icon={Plus} onClick={() => setLines([...lines, { partId: '', qty: '1' }])}>Ajouter une pièce</Button>
        </div>
        <Field label="Main-d’œuvre (FCFA)">
          <Input type="number" min={0} value={labor} onChange={(e) => setLabor(e.target.value)} />
        </Field>
        <Field label="Délai annoncé (jours)">
          <Input type="number" min={1} value={delay} onChange={(e) => setDelay(e.target.value)} />
        </Field>
        <Field label="Montant total du devis (FCFA)" hint={`Calcul pièces + main-d’œuvre : ${fcfa(suggested)}`}>
          <Input type="number" min={0} value={quote} onChange={(e) => setQuote(e.target.value)} placeholder={String(suggested)} />
        </Field>
      </div>
    </Modal>
  )
}

function ReasonModal({ r, kind, onClose }: { r: RepairOrder; kind: 'refuse' | 'change'; onClose: () => void }) {
  const { repairAction } = useStore()
  const toast = useToast()
  const [reason, setReason] = useState('')
  const save = () => {
    if (!reason.trim()) return toast.error('Le motif est obligatoire pour la traçabilité.')
    toast.result(repairAction(r.id, { type: kind === 'refuse' ? 'refuse' : 'requestChange', reason: reason.trim() }))
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={kind === 'refuse' ? 'Refuser le devis' : 'Demander une modification du devis'} subtitle={`${r.id} — devis de ${fcfa(r.quote ?? 0)}`} footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant={kind === 'refuse' ? 'danger' : 'primary'} onClick={save}>{kind === 'refuse' ? 'Refuser' : 'Envoyer la demande'}</Button></>}>
      <Field label="Motif">
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={kind === 'refuse' ? 'Ex. intervention non prioritaire, budget épuisé…' : 'Ex. main-d’œuvre trop élevée, préciser les pièces…'} />
      </Field>
    </Modal>
  )
}

function CompleteModal({ r, onClose }: { r: RepairOrder; onClose: () => void }) {
  const { repairAction } = useStore()
  const toast = useToast()
  const [invoiced, setInvoiced] = useState(String(r.approved ?? r.quote ?? r.estimate))
  const [work, setWork] = useState('')
  const amount = Number(invoiced) || 0
  const over = amount - (r.approved ?? 0)
  const save = () => {
    if (amount <= 0) return toast.error('Saisissez le montant de la facture.')
    if (!work.trim()) return toast.error('Décrivez brièvement les travaux réalisés.')
    toast.result(repairAction(r.id, { type: 'complete', invoiced: amount, work: work.trim() }))
    onClose()
  }
  return (
    <Modal open onClose={onClose} title="Enregistrer les travaux réalisés" subtitle={`${r.id} — montant approuvé ${fcfa(r.approved ?? 0)}`} footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" icon={CheckCircle2} onClick={save}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <Field label="Travaux réalisés">
          <Textarea value={work} onChange={(e) => setWork(e.target.value)} placeholder="Ex. remplacement du kit d’embrayage, essai routier concluant" />
        </Field>
        <Field label="Montant facturé par le garage (FCFA)">
          <Input type="number" min={0} value={invoiced} onChange={(e) => setInvoiced(e.target.value)} />
        </Field>
        {over > 0 && (
          <div className="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
            <ClipboardCheck className="mt-0.5 size-4 shrink-0" />
            La facture dépasse le montant approuvé de {fcfa(over)}. Une validation complémentaire sera nécessaire avant la clôture.
          </div>
        )}
      </div>
    </Modal>
  )
}
