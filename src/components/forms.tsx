import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { AssignmentMode, ExpenseCategory, RepairOrder } from '../data/types'
import { DEMO_USER, useStore } from '../store/store'
import { useToast } from './toast'
import { Button, Field, Input, Modal, Select, Textarea } from './ui'
import { fcfa, fromInputDate, num, toInputDate, todayIso } from '../lib/format'
import { assetLabel } from '../lib/selectors'

export const EXPENSE_CATEGORIES: ExpenseCategory[] = ['Carburant', 'Réparation', 'Entretien préventif', 'Pneumatiques', 'Batterie', 'Assurance', 'Visite technique', 'Péages et déplacements', 'Pièces détachées', 'Autres dépenses']

function AssetSelect({ value, onChange, filter }: { value: string; onChange: (v: string) => void; filter?: (k: 'vehicule' | 'equipement') => boolean }) {
  const { state } = useStore()
  const list = state.assets.filter((a) => !filter || filter(a.kind))
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} required>
      <option value="">Sélectionner un actif…</option>
      {list.map((a) => (
        <option key={a.id} value={a.id}>
          {a.id} — {assetLabel(a)} {a.plate ? `(${a.plate})` : ''}
        </option>
      ))}
    </Select>
  )
}

// ---------- Panne / ordre de réparation ----------
export function RepairForm({ open, onClose, assetId, mode = 'ordre' }: { open: boolean; onClose: () => void; assetId?: string; mode?: 'panne' | 'ordre' }) {
  const { state, createRepair } = useStore()
  const toast = useToast()
  const nav = useNavigate()
  const [f, setF] = useState({ assetId: assetId ?? '', description: '', urgency: 'normale' as RepairOrder['urgency'], garageId: '', estimate: '', quote: '', labor: '', partId: '', partQty: '1', delay: '3', immobilize: false, photo: false })
  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }))
  const a = state.assets.find((x) => x.id === f.assetId)
  const submit = (asDraft: boolean) => {
    if (!f.assetId || !f.description.trim()) return toast.error('Indiquez l’actif concerné et la description de la panne.')
    const id = createRepair({
      assetId: f.assetId,
      description: f.description.trim(),
      urgency: f.urgency,
      declarant: DEMO_USER,
      estimate: Number(f.estimate) || 0,
      quote: f.quote ? Number(f.quote) : undefined,
      labor: Number(f.labor) || 0,
      garageId: f.garageId || undefined,
      parts: f.partId ? [{ partId: f.partId, qty: Math.max(1, Number(f.partQty) || 1) }] : [],
      delayDays: Number(f.delay) || 3,
      submit: !asDraft,
      immobilize: f.immobilize,
    })
    toast.success(asDraft ? `Brouillon ${id} enregistré` : `Ordre ${id} créé — ${a?.id} passe en ${f.immobilize ? 'immobilisation' : 'maintenance'}`)
    onClose()
    nav(`/reparations/${id}`)
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={mode === 'panne' ? 'Déclarer une panne' : 'Créer un ordre de réparation'}
      subtitle="Le numéro d’ordre est attribué automatiquement."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={() => submit(true)}>Enregistrer en brouillon</Button>
          <Button variant="primary" onClick={() => submit(false)}>
            {mode === 'panne' ? 'Déclarer la panne' : 'Créer et soumettre'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Véhicule ou équipement" className="sm:col-span-2">
          {assetId ? <Input value={`${a?.id} — ${assetLabel(a)}`} disabled /> : <AssetSelect value={f.assetId} onChange={(v) => set('assetId', v)} />}
        </Field>
        <Field label="Description de la panne" className="sm:col-span-2">
          <Textarea value={f.description} onChange={(e) => set('description', e.target.value)} placeholder="Ex. bruit anormal au freinage, voyant moteur allumé…" />
        </Field>
        <Field label="Niveau d’urgence">
          <Select value={f.urgency} onChange={(e) => set('urgency', e.target.value)}>
            <option value="faible">Faible</option>
            <option value="normale">Normale</option>
            <option value="haute">Haute</option>
            <option value="critique">Critique (sécurité)</option>
          </Select>
        </Field>
        <Field label="Garage ou atelier">
          <Select value={f.garageId} onChange={(e) => set('garageId', e.target.value)}>
            <option value="">À déterminer</option>
            {state.garages.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Coût estimé (FCFA)">
          <Input type="number" min={0} value={f.estimate} onChange={(e) => set('estimate', e.target.value)} placeholder="150000" />
        </Field>
        <Field label="Délai estimé (jours)">
          <Input type="number" min={1} value={f.delay} onChange={(e) => set('delay', e.target.value)} />
        </Field>
        {mode === 'ordre' && (
          <>
            <Field label="Montant du devis (FCFA)" hint="Facultatif à ce stade">
              <Input type="number" min={0} value={f.quote} onChange={(e) => set('quote', e.target.value)} />
            </Field>
            <Field label="Main-d’œuvre (FCFA)">
              <Input type="number" min={0} value={f.labor} onChange={(e) => set('labor', e.target.value)} />
            </Field>
            <Field label="Pièce prévue">
              <Select value={f.partId} onChange={(e) => set('partId', e.target.value)}>
                <option value="">Aucune</option>
                {state.parts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.qty} en stock
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Quantité">
              <Input type="number" min={1} value={f.partQty} onChange={(e) => set('partQty', e.target.value)} />
            </Field>
          </>
        )}
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={f.photo} onChange={(e) => set('photo', e.target.checked)} /> Joindre des photos illustratives (simulation)
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={f.immobilize} onChange={(e) => set('immobilize', e.target.checked)} /> Immobiliser l’actif immédiatement
        </label>
      </div>
    </Modal>
  )
}

// ---------- Dépense ----------
export function ExpenseForm({ open, onClose, assetId, category }: { open: boolean; onClose: () => void; assetId?: string; category?: ExpenseCategory }) {
  const { state, addExpense } = useStore()
  const toast = useToast()
  const [f, setF] = useState({ assetId: assetId ?? '', date: toInputDate(todayIso()), category: category ?? ('Carburant' as ExpenseCategory), supplier: '', amount: '', liters: '', price: '675', meter: '', description: '', invoiceRef: '', receipt: true, status: 'attente' as 'attente' | 'valide' })
  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }))
  const isFuel = f.category === 'Carburant'
  const amount = isFuel ? (Number(f.liters) || 0) * (Number(f.price) || 0) : Number(f.amount) || 0
  const a = state.assets.find((x) => x.id === f.assetId)
  const save = () => {
    if (!f.assetId) return toast.error('Sélectionnez un véhicule ou un équipement.')
    if (amount <= 0) return toast.error('Le montant doit être supérieur à zéro.')
    addExpense({
      assetId: f.assetId,
      date: fromInputDate(f.date),
      category: f.category,
      supplier: f.supplier || (isFuel ? 'Station (saisie manuelle)' : 'Fournisseur (saisie manuelle)'),
      quantity: isFuel ? Number(f.liters) : undefined,
      unitPrice: isFuel ? Number(f.price) : undefined,
      meter: f.meter ? Number(f.meter) : a?.kind === 'vehicule' ? a.mileage : a?.hours,
      amount,
      status: f.status,
      receipt: f.receipt,
      invoiceRef: f.invoiceRef || '—',
      description: f.description || f.category,
    })
    toast.success(`Dépense de ${fcfa(amount)} ajoutée à ${f.assetId}`)
    onClose()
  }
  return (
    <Modal open={open} onClose={onClose} wide title="Ajouter une dépense" subtitle="La dépense est immédiatement rattachée à l’historique de l’actif et aux rapports." footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save}>Enregistrer la dépense</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Actif concerné" className="sm:col-span-2">
          {assetId ? <Input value={`${a?.id} — ${assetLabel(a)}`} disabled /> : <AssetSelect value={f.assetId} onChange={(v) => set('assetId', v)} />}
        </Field>
        <Field label="Date">
          <Input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} />
        </Field>
        <Field label="Catégorie">
          <Select value={f.category} onChange={(e) => set('category', e.target.value)}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Fournisseur">
          <Input value={f.supplier} onChange={(e) => set('supplier', e.target.value)} placeholder={isFuel ? 'Station Faso Énergie — Ouaga 2000' : 'Garage Wendpanga'} />
        </Field>
        {isFuel ? (
          <>
            <Field label="Quantité (litres)">
              <Input type="number" min={0} value={f.liters} onChange={(e) => set('liters', e.target.value)} />
            </Field>
            <Field label="Prix au litre (FCFA)">
              <Input type="number" min={0} value={f.price} onChange={(e) => set('price', e.target.value)} />
            </Field>
            <Field label={a?.kind === 'equipement' ? 'Heures moteur au plein' : 'Kilométrage au plein'}>
              <Input type="number" min={0} value={f.meter} onChange={(e) => set('meter', e.target.value)} placeholder={a ? num((a.kind === 'vehicule' ? a.mileage : a.hours) ?? 0) : ''} />
            </Field>
          </>
        ) : (
          <Field label="Montant (FCFA)">
            <Input type="number" min={0} value={f.amount} onChange={(e) => set('amount', e.target.value)} />
          </Field>
        )}
        <Field label="Référence de facture ou bon">
          <Input value={f.invoiceRef} onChange={(e) => set('invoiceRef', e.target.value)} placeholder="FAC-2026-0412" />
        </Field>
        <Field label="Statut de validation">
          <Select value={f.status} onChange={(e) => set('status', e.target.value)}>
            <option value="attente">En attente de validation</option>
            <option value="valide">Validée</option>
          </Select>
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <Input value={f.description} onChange={(e) => set('description', e.target.value)} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
          <input type="checkbox" checked={f.receipt} onChange={(e) => set('receipt', e.target.checked)} /> Justificatif joint (pièce fictive)
        </label>
        <div className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600 sm:col-span-2">
          Montant total : <span className="tnum font-semibold text-slate-900">{fcfa(amount)}</span>
        </div>
      </div>
    </Modal>
  )
}

// ---------- Relevé compteur ----------
export function MeterForm({ open, onClose, assetId }: { open: boolean; onClose: () => void; assetId: string }) {
  const { state, recordMeter } = useStore()
  const toast = useToast()
  const a = state.assets.find((x) => x.id === assetId)
  const current = a?.kind === 'vehicule' ? a?.mileage : a?.hours
  const [v, setV] = useState(String(current ?? ''))
  const [date, setDate] = useState(toInputDate(todayIso()))
  const unit = a?.kind === 'vehicule' ? 'km' : 'h'
  const save = () => {
    const r = recordMeter(assetId, Number(v), fromInputDate(date))
    toast.result(r, `Relevé de ${num(Number(v))} ${unit} enregistré`)
    if (r.ok) onClose()
  }
  return (
    <Modal open={open} onClose={onClose} title={a?.kind === 'vehicule' ? 'Enregistrer un relevé kilométrique' : 'Enregistrer un relevé d’heures moteur'} subtitle={`${assetId} — valeur actuelle : ${num(current ?? 0)} ${unit}`} footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save}>Enregistrer</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`Nouveau relevé (${unit})`}>
          <Input type="number" value={v} onChange={(e) => setV(e.target.value)} />
        </Field>
        <Field label="Date du relevé">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

// ---------- Affectation ----------
export function AssignForm({ open, onClose, assetId, driverId }: { open: boolean; onClose: () => void; assetId?: string; driverId?: string }) {
  const { state, profile, assign } = useStore()
  const toast = useToast()
  const a0 = state.assets.find((x) => x.id === assetId)
  const [f, setF] = useState({ assetId: assetId ?? '', driverId: driverId ?? '', mode: 'personne' as AssignmentMode, service: a0?.service ?? profile.services[0], site: a0?.site ?? profile.sites[0], start: toInputDate(todayIso()), end: '', reason: '' })
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  const save = () => {
    if (!f.assetId) return toast.error('Sélectionnez un actif.')
    if (f.mode === 'personne' && !f.driverId) return toast.error('Une affectation individuelle nécessite un conducteur ou responsable.')
    if (f.end && f.end < f.start) return toast.error('La date de fin doit être postérieure à la date de début.')
    assign({ assetId: f.assetId, driverId: f.driverId || undefined, mode: f.mode, service: f.service, site: f.site, start: fromInputDate(f.start), end: f.end ? fromInputDate(f.end) : undefined, reason: f.reason || 'Affectation' })
    toast.success(`${f.assetId} affecté — ${f.site}`)
    onClose()
  }
  return (
    <Modal open={open} onClose={onClose} wide title="Nouvelle affectation" subtitle="L’affectation précédente de l’actif est automatiquement clôturée." footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save}>Valider l’affectation</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Véhicule ou équipement" className="sm:col-span-2">
          {assetId ? <Input value={`${a0?.id} — ${assetLabel(a0)}`} disabled /> : <AssetSelect value={f.assetId} onChange={(v) => set('assetId', v)} />}
        </Field>
        <Field label="Mode d’affectation">
          <Select value={f.mode} onChange={(e) => set('mode', e.target.value)}>
            <option value="personne">Attribué à une personne</option>
            <option value="service">Partagé par un service</option>
            <option value="pool">Pool de véhicules</option>
            <option value="chantier">Affecté temporairement à un chantier</option>
          </Select>
        </Field>
        <Field label="Conducteur ou responsable">
          <Select value={f.driverId} onChange={(e) => set('driverId', e.target.value)}>
            <option value="">—</option>
            {state.drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} — {d.role}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Service">
          <Select value={f.service} onChange={(e) => set('service', e.target.value)}>
            {profile.services.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <Field label="Site">
          <Select value={f.site} onChange={(e) => set('site', e.target.value)}>
            {profile.sites.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <Field label="Date de début">
          <Input type="date" value={f.start} onChange={(e) => set('start', e.target.value)} />
        </Field>
        <Field label="Date de fin (facultative)">
          <Input type="date" value={f.end} onChange={(e) => set('end', e.target.value)} />
        </Field>
        <Field label="Motif" className="sm:col-span-2">
          <Input value={f.reason} onChange={(e) => set('reason', e.target.value)} placeholder="Ex. renfort chantier, véhicule de fonction…" />
        </Field>
      </div>
    </Modal>
  )
}
