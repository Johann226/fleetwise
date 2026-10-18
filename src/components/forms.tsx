import { useState } from 'react'
import type { ReactNode } from 'react'
import { clsx } from 'clsx'
import { Camera, CheckCheck, Plus, Trash2 } from 'lucide-react'
import type { Affectation, Asset, CheckValue, ExpenseCategory, Incident, Inspection, QuoteLine, RepairOrder } from '../data/types'
import { INSPECTION_ITEMS } from '../data/types'
import { useStore } from '../store/store'
import type { InspectionInput, Result } from '../store/store'
import { useToast } from './toast'
import { Badge, Button, Field, Input, Modal, MoneyInput, Select, Textarea } from './ui'
import { fcfa, fmtDate, fromInputDate, num, toInputDate, todayIso } from '../lib/format'
import { INSPECTION_LABEL, assetLabel, orgName } from '../lib/selectors'
import { licenceExpired } from '../lib/workflow'

export const EXPENSE_CATEGORIES: ExpenseCategory[] = ['Carburant', 'Réparation', 'Entretien préventif', 'Pneumatiques', 'Batterie', 'Assurance', 'Visite technique', 'Péages et déplacements', 'Pièces détachées', 'Autres dépenses']
export const VEHICLE_CATEGORIES = ['Pick-up', 'Pick-up 4x4', '4x4', 'Berline', 'SUV', 'Minibus', 'Autobus', 'Fourgon', 'Camion', 'Moto']

const Err = ({ text }: { text?: string }) => (text ? <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-600/20 ring-inset">{text}</p> : null)

/** Exécute une action du moteur : notification, et fermeture seulement si elle a réussi. */
function useRun() {
  const toast = useToast()
  const [err, setErr] = useState<string>()
  const run = (r: Result, after?: () => void) => {
    toast.result(r)
    if (r.ok) {
      setErr(undefined)
      after?.()
    } else setErr(r.message)
    return r.ok
  }
  return { run, err, setErr }
}

// ---------- Photo (compressée localement, jamais envoyée) ----------
export function PhotoInput({ value, onChange, label = 'Photo (facultative)' }: { value?: string; onChange: (v?: string) => void; label?: string }) {
  const [busy, setBusy] = useState(false)
  const read = (file: File) => {
    setBusy(true)
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const k = Math.min(1, 640 / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k)
      c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      onChange(c.toDataURL('image/jpeg', 0.6))
      URL.revokeObjectURL(url)
      setBusy(false)
    }
    img.onerror = () => setBusy(false)
    img.src = url
  }
  return (
    <div>
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      <div className="flex items-center gap-3">
        {value && <img src={value} alt="Photo jointe" className="h-16 w-20 rounded object-cover ring-1 ring-line" />}
        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-line bg-white px-3 text-sm text-slate-700 shadow-sm hover:bg-slate-50">
          <Camera className="size-4" /> {busy ? 'Traitement…' : value ? 'Remplacer' : 'Prendre ou joindre une photo'}
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => e.target.files?.[0] && read(e.target.files[0])} />
        </label>
        {value && (
          <button className="text-xs text-slate-500 hover:text-red-600" onClick={() => onChange(undefined)}>
            Retirer
          </button>
        )}
      </div>
      <p className="mt-1 text-[11px] text-slate-400">La photo est réduite et conservée uniquement dans ce navigateur (démonstration).</p>
    </div>
  )
}

// ---------- Inspection (départ, remise, restitution) ----------
const CHECK: { v: CheckValue; label: string; cls: string }[] = [
  { v: 'ok', label: 'Conforme', cls: 'bg-emerald-600 text-white ring-emerald-600' },
  { v: 'defaut', label: 'Défaut', cls: 'bg-amber-500 text-white ring-amber-500' },
  { v: 'critique', label: 'Critique', cls: 'bg-red-600 text-white ring-red-600' },
]

const CHECK_LABEL: Record<CheckValue, string> = { ok: 'Conforme', defaut: 'Défaut', critique: 'Critique' }

/** Contrôle en six points : chaque point doit être renseigné (raccourci « Tout conforme »). Avec `reference`,
 *  l'état constaté à la remise est rappelé point par point et les dégradations sont signalées. */
export function InspectionFields({ value, onChange, minKm, withFuel, reference }: { value: InspectionInput; onChange: (v: InspectionInput) => void; minKm: number; withFuel?: boolean; reference?: Inspection }) {
  const vals = Object.values(value.items)
  const critical = vals.includes('critique')
  const anomaly = vals.some((x) => x && x !== 'ok')
  const done = INSPECTION_ITEMS.filter((k) => value.items[k]).length
  const rank = { ok: 0, defaut: 1, critique: 2 }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={clsx('text-xs font-medium', done === INSPECTION_ITEMS.length ? 'text-emerald-700' : 'text-slate-500')}>
          {done}/{INSPECTION_ITEMS.length} points contrôlés
        </span>
        <Button size="sm" icon={CheckCheck} onClick={() => onChange({ ...value, items: Object.fromEntries(INSPECTION_ITEMS.map((k) => [k, value.items[k] ?? 'ok'])) })}>
          {done ? 'Le reste est conforme' : 'Tout est conforme'}
        </Button>
      </div>
      <div className="divide-y divide-line rounded-md border border-line">
        {INSPECTION_ITEMS.map((k) => {
          const ref = reference?.items[k]
          const worse = ref && value.items[k] && rank[value.items[k]!] > rank[ref]
          return (
            <div key={k} className={clsx('flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between', worse && 'bg-amber-50/60')}>
              <span className="text-sm text-slate-700">
                {INSPECTION_LABEL[k]}
                {ref && (
                  <span className="mt-0.5 block text-[11px] text-slate-500">
                    À la remise : {CHECK_LABEL[ref]}
                    {worse && <span className="font-medium text-amber-700"> — dégradation constatée</span>}
                  </span>
                )}
              </span>
              <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label={INSPECTION_LABEL[k]}>
                {CHECK.map((c) => (
                  <button key={c.v} type="button" role="radio" aria-checked={value.items[k] === c.v} onClick={() => onChange({ ...value, items: { ...value.items, [k]: c.v } })} className={clsx('h-9 rounded-md px-2 text-xs font-medium ring-1', value.items[k] === c.v ? c.cls : 'bg-white text-slate-600 ring-line hover:bg-slate-50')}>
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      {critical && <div className="rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700 ring-1 ring-red-600/25 ring-inset">Défaut critique : le véhicule sera interdit de circulation et aucun départ ne sera possible. Le responsable sera alerté.</div>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Kilométrage relevé au compteur" hint={`Au moins ${num(minKm)} km (dernier relevé connu)`} error={value.km && value.km < minKm ? `Inférieur au dernier relevé (${num(minKm)} km)` : undefined}>
          <Input type="number" inputMode="numeric" value={value.km || ''} onChange={(e) => onChange({ ...value, km: Number(e.target.value) })} />
        </Field>
        {withFuel && (
          <Field label="Niveau de carburant">
            <Select value={value.fuelLevel ?? '1/2'} onChange={(e) => onChange({ ...value, fuelLevel: e.target.value })}>
              {['Réserve', '1/4', '1/2', '3/4', 'Plein'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </Field>
        )}
      </div>
      <Field label={anomaly ? 'Commentaire (décrivez l’anomalie)' : 'Commentaire (facultatif)'}>
        <Textarea value={value.comment} onChange={(e) => onChange({ ...value, comment: e.target.value })} />
      </Field>
      {anomaly && <PhotoInput value={value.photo} onChange={(photo) => onChange({ ...value, photo })} label="Photo de l’anomalie (facultative)" />}
    </div>
  )
}

export const emptyInspection = (km: number): InspectionInput => ({ items: {}, comment: '', km, fuelLevel: '1/2' })
export const inspectionComplete = (v: InspectionInput) => INSPECTION_ITEMS.every((k) => v.items[k])

export function InspectionModal({ open, onClose, title, subtitle, vehicle, onSubmit, reference, intro, extra, confirmLabel = 'Enregistrer l’état des lieux' }: { open: boolean; onClose: () => void; title: string; subtitle?: string; vehicle: Asset; onSubmit: (v: InspectionInput) => Result; reference?: Inspection; intro?: ReactNode; extra?: ReactNode; confirmLabel?: string }) {
  const [v, setV] = useState(() => emptyInspection(vehicle.mileage))
  const { run, err } = useRun()
  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={title}
      subtitle={subtitle ?? `${vehicle.id} · ${assetLabel(vehicle)} · ${vehicle.plate}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" disabled={!inspectionComplete(v)} onClick={() => run(onSubmit(v), onClose)}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {intro && <div className="mb-3 text-sm text-slate-600">{intro}</div>}
      {extra && <div className="mb-3">{extra}</div>}
      <InspectionFields value={v} onChange={setV} minKm={vehicle.mileage} withFuel reference={reference} />
      <Err text={err} />
    </Modal>
  )
}

// ---------- Véhicule ----------
export function VehicleForm({ open, onClose, vehicle, onSaved }: { open: boolean; onClose: () => void; vehicle?: Asset; onSaved?: (id: string) => void }) {
  const { addVehicle, updateVehicle } = useStore()
  const { run, err, setErr } = useRun()
  const [f, setF] = useState(() => ({
    inventoryCode: vehicle?.inventoryCode ?? '',
    plate: vehicle?.plate ?? '',
    vin: vehicle?.vin ?? '',
    category: vehicle?.category ?? 'Pick-up',
    brand: vehicle?.brand ?? '',
    model: vehicle?.model ?? '',
    year: String(vehicle?.year ?? new Date().getFullYear()),
    fuel: vehicle?.fuel ?? 'Gasoil',
    seats: String(vehicle?.seats ?? 5),
    color: vehicle?.color ?? 'Blanc',
    mileage: String(vehicle?.mileage ?? 0),
    site: vehicle?.site ?? '',
    acquisitionValue: String(vehicle?.acquisitionValue ?? ''),
    acquisitionDate: toInputDate(vehicle?.acquisitionDate ?? todayIso()),
    serviceIntervalKm: String(vehicle?.serviceIntervalKm ?? ''),
    serviceIntervalDays: String(vehicle?.serviceIntervalDays ?? ''),
  }))
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  const save = () => {
    if (!f.plate.trim() || !f.brand.trim() || !f.model.trim()) return setErr('Immatriculation, marque et modèle sont obligatoires.')
    const base = { inventoryCode: f.inventoryCode.trim(), plate: f.plate.trim().toUpperCase(), vin: f.vin.trim().toUpperCase(), category: f.category, brand: f.brand.trim(), model: f.model.trim(), year: Number(f.year), fuel: f.fuel as Asset['fuel'], seats: Number(f.seats) || 1, color: f.color, site: f.site.trim() || 'Siège', acquisitionValue: Number(f.acquisitionValue) || 0 }
    if (vehicle) run(updateVehicle(vehicle.id, { ...base, serviceIntervalKm: Number(f.serviceIntervalKm) || undefined, serviceIntervalDays: Number(f.serviceIntervalDays) || undefined }), onClose)
    else {
      const r = addVehicle({ ...base, mileage: Number(f.mileage) || 0, acquisitionDate: fromInputDate(f.acquisitionDate) })
      run(r, () => {
        onClose()
        if (r.ok && r.id) onSaved?.(r.id)
      })
    }
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={vehicle ? `Modifier la fiche ${vehicle.id}` : 'Enregistrer un véhicule'}
      subtitle={vehicle ? 'Chaque modification est tracée dans le journal (ancienne et nouvelle valeur).' : 'L’identifiant interne et le QR code sont générés automatiquement.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" onClick={save}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="Code d’inventaire officiel" hint="Saisi tel qu’attribué par votre organisation" className="sm:col-span-2">
          <Input value={f.inventoryCode} onChange={set('inventoryCode')} placeholder="Selon votre nomenclature" />
        </Field>
        <Field label="Immatriculation *">
          <Input value={f.plate} onChange={set('plate')} placeholder="Ex. 11 JJ 2345" />
        </Field>
        <Field label="Numéro de châssis (VIN)" className="sm:col-span-2">
          <Input value={f.vin} onChange={set('vin')} />
        </Field>
        <Field label="Catégorie">
          <Select value={f.category} onChange={set('category')}>
            {VEHICLE_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Marque *">
          <Input value={f.brand} onChange={set('brand')} />
        </Field>
        <Field label="Modèle *">
          <Input value={f.model} onChange={set('model')} />
        </Field>
        <Field label="Année">
          <Input type="number" value={f.year} onChange={set('year')} />
        </Field>
        <Field label="Énergie">
          <Select value={f.fuel} onChange={set('fuel')}>
            <option>Gasoil</option>
            <option>Essence</option>
          </Select>
        </Field>
        <Field label="Places">
          <Input type="number" value={f.seats} onChange={set('seats')} />
        </Field>
        <Field label="Couleur">
          <Input value={f.color} onChange={set('color')} />
        </Field>
        {!vehicle && (
          <Field label="Kilométrage actuel">
            <Input type="number" value={f.mileage} onChange={set('mileage')} />
          </Field>
        )}
        <Field label="Site de rattachement">
          <Input value={f.site} onChange={set('site')} />
        </Field>
        <Field label="Valeur d’acquisition (FCFA)">
          <MoneyInput value={f.acquisitionValue} onChange={(x) => setF((y) => ({ ...y, acquisitionValue: x }))} />
        </Field>
        {!vehicle && (
          <Field label="Date d’acquisition">
            <Input type="date" value={f.acquisitionDate} onChange={set('acquisitionDate')} />
          </Field>
        )}
        {vehicle && (
          <>
            <Field label="Intervalle d’entretien (km)" hint="Vide : aucune échéance calculée">
              <Input type="number" value={f.serviceIntervalKm} onChange={set('serviceIntervalKm')} />
            </Field>
            <Field label="Intervalle d’entretien (jours)">
              <Input type="number" value={f.serviceIntervalDays} onChange={set('serviceIntervalDays')} />
            </Field>
          </>
        )}
      </div>
      <Err text={err} />
    </Modal>
  )
}

// ---------- Affectation ----------
export function AffectationForm({ open, onClose, vehicle }: { open: boolean; onClose: () => void; vehicle: Asset }) {
  const { state, proposeAffectation } = useStore()
  const { run, err } = useRun()
  const orgs = state.organizations.filter((o) => o.active && o.id !== vehicle.ownerOrgId && o.type !== 'centrale')
  const [f, setF] = useState({ beneficiaryOrgId: orgs.find((o) => o.id === 'ORG-EDU')?.id ?? orgs[0]?.id ?? '', start: toInputDate(todayIso()), end: '', conditions: 'Usage administratif. Entretien courant et carburant à la charge du bénéficiaire.', delegationMax: '250000', receptionBy: 'beneficiaire' as Affectation['receptionBy'], costBearer: 'beneficiaire' as Affectation['costBearer'] })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={`Proposer une affectation — ${vehicle.id}`}
      subtitle="L’affectation met le véhicule à disposition : la propriété reste à votre organisation."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" onClick={() => run(proposeAffectation({ vehicleId: vehicle.id, beneficiaryOrgId: f.beneficiaryOrgId, start: fromInputDate(f.start), end: f.end ? fromInputDate(f.end) : undefined, conditions: f.conditions, delegationMax: Number(f.delegationMax) || 0, receptionBy: f.receptionBy, costBearer: f.costBearer }), onClose)}>
            Envoyer la proposition
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Organisation bénéficiaire" className="sm:col-span-2">
          <Select value={f.beneficiaryOrgId} onChange={set('beneficiaryOrgId')}>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.short} — {o.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Début">
          <Input type="date" value={f.start} onChange={set('start')} />
        </Field>
        <Field label="Fin (facultative)">
          <Input type="date" value={f.end} onChange={set('end')} />
        </Field>
        <Field label="Plafond de délégation pour les devis (FCFA)" hint="Au-delà, l’approbation revient au propriétaire">
          <MoneyInput value={f.delegationMax} onChange={(x) => setF((y) => ({ ...y, delegationMax: x }))} />
        </Field>
        <Field label="Réception des travaux de réparation" hint="Une autre personne que celle qui a autorisé la dépense">
          <Select value={f.receptionBy} onChange={set('receptionBy')}>
            <option value="beneficiaire">Par le bénéficiaire</option>
            <option value="proprietaire">Par le propriétaire</option>
          </Select>
        </Field>
        <Field label="Réparations payées par" hint="Organisation à laquelle la dépense est imputée" className="sm:col-span-2">
          <Select value={f.costBearer} onChange={set('costBearer')}>
            <option value="beneficiaire">L’organisation bénéficiaire (budget de fonctionnement)</option>
            <option value="proprietaire">L’organisation propriétaire</option>
          </Select>
        </Field>
        <Field label="Conditions d’usage" className="sm:col-span-2">
          <Textarea value={f.conditions} onChange={set('conditions')} />
        </Field>
      </div>
      <Err text={err} />
    </Modal>
  )
}

// ---------- Chauffeurs autorisés ----------
export function DriversModal({ open, onClose, vehicle }: { open: boolean; onClose: () => void; vehicle: Asset }) {
  const { state, setDrivers } = useStore()
  const { run, err } = useRun()
  const opOrg = vehicle.holderOrgId ?? vehicle.ownerOrgId
  const drivers = state.users.filter((u) => u.active && u.roles.some((r) => r.role === 'chauffeur' && r.orgId === opOrg))
  const [sel, setSel] = useState<string[]>(vehicle.authorizedDriverIds)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Chauffeurs autorisés — ${vehicle.id}`}
      subtitle={`Chauffeurs de ${orgName(state, opOrg)} uniquement`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" onClick={() => run(setDrivers(vehicle.id, sel), onClose)}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="divide-y divide-line rounded-md border border-line">
        {drivers.map((u) => {
          const busy = state.assets.filter((a) => a.id !== vehicle.id && a.authorizedDriverIds.includes(u.id)).map((a) => a.id)
          const expired = licenceExpired(u)
          const blocked = expired && !vehicle.authorizedDriverIds.includes(u.id)
          return (
            <label key={u.id} className={clsx('flex items-start gap-3 px-3 py-2.5', blocked ? 'cursor-not-allowed bg-slate-50/60' : 'cursor-pointer hover:bg-slate-50')}>
              <input type="checkbox" className="mt-1" disabled={blocked} checked={sel.includes(u.id)} onChange={(e) => setSel((x) => (e.target.checked ? [...x, u.id] : x.filter((y) => y !== u.id)))} />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-slate-800">{u.name}</span>
                <span className="block text-xs text-slate-500">
                  {u.licence ? `Permis ${u.licence.category}` : 'Permis non renseigné'}
                  {expired && <span className="font-medium text-red-600"> · permis expiré le {fmtDate(u.licence!.expires)}{blocked ? ' : autorisation impossible' : ' : retirez l’autorisation'}</span>}
                  {busy.length > 0 && ` · déjà autorisé sur ${busy.join(', ')}`}
                </span>
              </span>
            </label>
          )
        })}
        {!drivers.length && <div className="px-3 py-4 text-sm text-slate-500">Aucun chauffeur enregistré pour cette organisation.</div>}
      </div>
      <Err text={err} />
    </Modal>
  )
}

// ---------- Incident / panne ----------
export function IncidentForm({ open, onClose, vehicle, tripId, onDone }: { open: boolean; onClose: () => void; vehicle: Asset; tripId?: string; onDone?: () => void }) {
  const { declareIncident } = useStore()
  const { run, err } = useRun()
  const [f, setF] = useState({ type: 'Panne' as Incident['type'], severity: 'moderee' as Incident['severity'], place: '', description: '', photo: undefined as string | undefined })
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Déclarer une panne ou un incident"
      subtitle={`${vehicle.id} · ${assetLabel(vehicle)} · ${vehicle.plate}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="danger" onClick={() => run(declareIncident({ vehicleId: vehicle.id, ...f, tripId }), () => (onClose(), onDone?.()))}>
            Déclarer
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Type">
          <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as Incident['type'] })}>
            {(['Panne', 'Accident', 'Dommage', 'Crevaison'] as const).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </Field>
        <Field label="Gravité" hint="Grave : le véhicule est aussitôt interdit de circulation">
          <Select value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value as Incident['severity'] })}>
            <option value="mineure">Mineure</option>
            <option value="moderee">Modérée</option>
            <option value="grave">Grave</option>
          </Select>
        </Field>
        <Field label="Lieu" className="sm:col-span-2">
          <Input value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} placeholder="Ex. RN3, sortie de Kaya" />
        </Field>
        <Field label="Description *" className="sm:col-span-2">
          <Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Ex. bruit métallique au freinage, voyant moteur allumé…" />
        </Field>
        <div className="sm:col-span-2">
          <PhotoInput value={f.photo} onChange={(photo) => setF({ ...f, photo })} />
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">Une panne, un accident ou un dommage crée une demande de réparation transmise au responsable du véhicule. Tant qu’elle n’est pas prise en charge par un garage, aucun nouveau départ n’est possible.</p>
      <Err text={err} />
    </Modal>
  )
}

// ---------- Devis détaillé (garage) ----------
export function LinesEditor({ lines, onChange, priced = true }: { lines: QuoteLine[]; onChange: (l: QuoteLine[]) => void; priced?: boolean }) {
  const upd = (i: number, patch: Partial<QuoteLine>) => onChange(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)))
  return (
    <div className="space-y-2">
      <div className="hidden grid-cols-[100px_1fr_70px_150px_32px] gap-2 text-[11px] font-medium text-slate-500 sm:grid">
        <span>Référence</span>
        <span>Désignation</span>
        <span>Qté</span>
        <span>{priced ? 'Prix unitaire' : ''}</span>
        <span />
      </div>
      {lines.map((l, i) => (
        <div key={i} className="grid grid-cols-[1fr_70px] gap-2 rounded-md border border-line p-2 sm:grid-cols-[100px_1fr_70px_150px_32px] sm:border-0 sm:p-0">
          <Input placeholder="Réf." value={l.ref} onChange={(e) => upd(i, { ref: e.target.value })} className="col-span-2 sm:col-span-1" />
          <Input placeholder="Désignation" value={l.label} onChange={(e) => upd(i, { label: e.target.value })} />
          <Input type="number" min={1} aria-label="Quantité" value={l.qty} onChange={(e) => upd(i, { qty: Number(e.target.value) })} />
          <div className={clsx(!priced && 'invisible')}>
            <MoneyInput aria-label="Prix unitaire" placeholder="Prix unitaire" value={String(l.unitPrice || '')} onChange={(x) => upd(i, { unitPrice: Number(x) })} />
          </div>
          <button onClick={() => onChange(lines.filter((_, k) => k !== i))} className="grid h-9 place-items-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Supprimer la ligne">
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <Button size="sm" icon={Plus} onClick={() => onChange([...lines, { ref: '', label: '', qty: 1, unitPrice: 0 }])}>
        Ajouter une ligne
      </Button>
    </div>
  )
}

export function QuoteForm({ open, onClose, repair }: { open: boolean; onClose: () => void; repair: RepairOrder }) {
  const { garageSubmitQuote } = useStore()
  const { run, err } = useRun()
  const [lines, setLines] = useState<QuoteLine[]>(repair.quoteLines.length ? repair.quoteLines : [{ ref: '', label: '', qty: 1, unitPrice: 0 }])
  const [labor, setLabor] = useState(String(repair.labor || ''))
  const [delay, setDelay] = useState(String(repair.delayDays || 3))
  const parts = lines.reduce((t, l) => t + (l.qty || 0) * (l.unitPrice || 0), 0)
  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={`Devis détaillé — ${repair.id}`}
      subtitle="Le devis est soumis au responsable du véhicule : le garage ne peut jamais l’approuver lui-même."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" onClick={() => run(garageSubmitQuote(repair.id, lines, Number(labor) || 0, Number(delay) || 0), onClose)}>
            Soumettre le devis ({fcfa(parts + (Number(labor) || 0))})
          </Button>
        </>
      }
    >
      <Section title="Pièces et fournitures">
        <LinesEditor lines={lines} onChange={setLines} />
      </Section>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="Main-d’œuvre">
          <MoneyInput value={labor} onChange={setLabor} />
        </Field>
        <Field label="Délai estimé (jours)">
          <Input type="number" value={delay} onChange={(e) => setDelay(e.target.value)} />
        </Field>
        <div className="rounded-md bg-slate-50 px-3 py-2 text-sm ring-1 ring-line ring-inset">
          <div className="text-xs text-slate-500">Total du devis</div>
          <div className="tnum font-semibold text-slate-900">{fcfa(parts + (Number(labor) || 0))}</div>
          <div className="tnum text-[11px] text-slate-500">
            Pièces {fcfa(parts)} · MO {fcfa(Number(labor) || 0)}
          </div>
        </div>
      </div>
      <Err text={err} />
    </Modal>
  )
}

export function CompleteWorksForm({ open, onClose, repair }: { open: boolean; onClose: () => void; repair: RepairOrder }) {
  const { garageComplete } = useStore()
  const { run, err } = useRun()
  const [workDone, setWorkDone] = useState('')
  const [used, setUsed] = useState<QuoteLine[]>(repair.quoteLines.map((l) => ({ ...l })))
  const [invoiced, setInvoiced] = useState(String(repair.approved ?? repair.quote ?? ''))
  const extra = repair.supplements.filter((x) => x.status === 'autorise')
  const [ref, setRef] = useState(`FAC-${repair.id.slice(-3)}-${new Date().getMonth() + 1}`)
  const [file, setFile] = useState<string>()
  const over = (Number(invoiced) || 0) - (repair.approved ?? 0)
  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={`Travaux terminés — ${repair.id}`}
      subtitle="Facture et justificatifs transmis pour la réception des travaux."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" onClick={() => run(garageComplete(repair.id, { workDone, usedParts: used, invoiced: Number(invoiced) || 0, invoiceRef: ref, invoiceFile: file }), onClose)}>
            Déclarer terminé et transmettre
          </Button>
        </>
      }
    >
      <Field label="Travaux réalisés *">
        <Textarea value={workDone} onChange={(e) => setWorkDone(e.target.value)} placeholder="Ex. remplacement des plaquettes et disques avant, purge du circuit de freinage" />
      </Field>
      <div className="mt-4">
        <Section title="Pièces utilisées">
          <LinesEditor lines={used} onChange={setUsed} />
        </Section>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Montant facturé *" hint={`Montant autorisé : ${fcfa(repair.approved ?? 0)}${extra.length ? ` (dont ${extra.length} supplément(s) autorisé(s))` : ''}`} error={over > 0 ? `Dépasse de ${fcfa(over)} le montant autorisé` : undefined}>
          <MoneyInput value={invoiced} onChange={setInvoiced} />
        </Field>
        <Field label="Référence de la facture *">
          <Input value={ref} onChange={(e) => setRef(e.target.value)} />
        </Field>
      </div>
      {over > 0 && <div className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800 ring-1 ring-red-600/25 ring-inset">Une facture supérieure au montant autorisé sera refusée : aucun travail n’est payé sans accord préalable. Fermez cette fenêtre et utilisez « Demander un supplément » avant de réaliser des travaux non prévus.</div>}
      <div className="mt-3">
        <PhotoInput value={file} onChange={setFile} label="Facture ou justificatif (photo, facultatif)" />
      </div>
      <Err text={err} />
    </Modal>
  )
}

// ---------- Confier à un garage ----------
export function AssignGarageModal({ open, onClose, repair }: { open: boolean; onClose: () => void; repair: RepairOrder }) {
  const { state, assignGarage } = useStore()
  const { run, err } = useRun()
  const v = state.assets.find((a) => a.id === repair.assetId)!
  const list = state.garages.filter((g) => g.validated && (g.authorizedOrgIds.includes(v.holderOrgId ?? v.ownerOrgId) || g.authorizedOrgIds.includes(v.ownerOrgId)))
  const [g, setG] = useState(list[0]?.id ?? '')
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Confier ${repair.id} à un garage`}
      subtitle="Seuls les garages validés et autorisés pour cette organisation sont proposés."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" disabled={!g} onClick={() => run(assignGarage(repair.id, g), onClose)}>
            Confier le dossier
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        {list.map((x) => (
          <label key={x.id} className={clsx('flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5', g === x.id ? 'border-brand-500 bg-brand-50/50' : 'border-line hover:bg-slate-50')}>
            <input type="radio" className="mt-1" checked={g === x.id} onChange={() => setG(x.id)} />
            <span>
              <span className="block text-sm font-medium text-slate-800">{x.name}</span>
              <span className="block text-xs text-slate-500">
                {x.location} · {x.specialties.join(', ')} · délai moyen {x.avgDelay} j
              </span>
            </span>
          </label>
        ))}
        {!list.length && <p className="text-sm text-slate-500">Aucun garage autorisé pour cette organisation. L’administrateur de la plateforme gère les autorisations.</p>}
      </div>
      <Err text={err} />
    </Modal>
  )
}

// ---------- Demande de réparation (responsable) ----------
export function RepairRequestModal({ open, onClose, vehicle, onCreated }: { open: boolean; onClose: () => void; vehicle: Asset; onCreated?: (id: string) => void }) {
  const { createRepairRequest } = useStore()
  const { run, err } = useRun()
  const [d, setD] = useState('')
  const [u, setU] = useState<RepairOrder['urgency']>('normale')
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Demande de réparation — ${vehicle.id}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const r = createRepairRequest(vehicle.id, d, u)
              run(r, () => (onClose(), r.ok && r.id && onCreated?.(r.id)))
            }}
          >
            Créer la demande
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Description du besoin *">
          <Textarea value={d} onChange={(e) => setD(e.target.value)} />
        </Field>
        <Field label="Urgence">
          <Select value={u} onChange={(e) => setU(e.target.value as RepairOrder['urgency'])}>
            <option value="faible">Faible</option>
            <option value="normale">Normale</option>
            <option value="haute">Haute</option>
            <option value="critique">Critique (sécurité)</option>
          </Select>
        </Field>
      </div>
      <Err text={err} />
    </Modal>
  )
}

// ---------- Maintenance ----------
export function MaintenanceDoneModal({ open, onClose, taskId, vehicle, defaultCost }: { open: boolean; onClose: () => void; taskId: string; vehicle: Asset; defaultCost: number }) {
  const { state, completeMaintenance } = useStore()
  const { run, err } = useRun()
  const garages = state.garages.filter((g) => g.validated && (g.authorizedOrgIds.includes(vehicle.holderOrgId ?? vehicle.ownerOrgId) || g.authorizedOrgIds.includes(vehicle.ownerOrgId)))
  const [km, setKm] = useState(String(vehicle.mileage))
  const [cost, setCost] = useState(String(defaultCost))
  const [garage, setGarage] = useState(garages[0]?.id ?? '')
  const [ref, setRef] = useState('')
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Entretien réalisé — ${vehicle.id}`}
      subtitle={vehicle.serviceIntervalKm || vehicle.serviceIntervalDays ? `Plan du véhicule : tous les ${vehicle.serviceIntervalKm ? `${num(vehicle.serviceIntervalKm)} km` : ''}${vehicle.serviceIntervalKm && vehicle.serviceIntervalDays ? ' ou ' : ''}${vehicle.serviceIntervalDays ? `${vehicle.serviceIntervalDays} jours` : ''}` : 'Aucune règle d’intervalle : la prochaine échéance ne sera pas calculée.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" onClick={() => run(completeMaintenance(taskId, Number(km), Number(cost) || 0, garage, ref), onClose)}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Garage qui a réalisé l’entretien *" className="sm:col-span-2">
          <Select value={garage} onChange={(e) => setGarage(e.target.value)}>
            {garages.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Kilométrage à l’intervention">
          <Input type="number" value={km} onChange={(e) => setKm(e.target.value)} />
        </Field>
        <Field label="Montant de la facture *">
          <MoneyInput value={cost} onChange={setCost} />
        </Field>
        <Field label="Référence de la facture *" className="sm:col-span-2">
          <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Ex. FAC-WP-2026-131" />
        </Field>
      </div>
      <p className="mt-3 text-xs text-slate-500">La dépense est enregistrée « en attente » : elle sera validée par un responsable, comme toute facture.</p>
      <Err text={err} />
    </Modal>
  )
}

export function PlanMaintenanceModal({ open, onClose, vehicle }: { open: boolean; onClose: () => void; vehicle: Asset }) {
  const { planMaintenance } = useStore()
  const { run, err } = useRun()
  const [f, setF] = useState({ type: 'Vidange et filtres', date: '', km: '', cost: '70000' })
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Planifier un entretien — ${vehicle.id}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" onClick={() => run(planMaintenance(vehicle.id, f.type, f.date ? fromInputDate(f.date) : undefined, f.km ? Number(f.km) : undefined, Number(f.cost) || 0), onClose)}>
            Planifier
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Intervention" className="sm:col-span-2">
          <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
            {['Vidange et filtres', 'Révision générale', 'Freinage', 'Pneumatiques', 'Batterie', 'Climatisation', 'Courroie de distribution'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </Field>
        <Field label="Échéance (date)">
          <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        <Field label="Échéance (km)" hint={`Actuel : ${num(vehicle.mileage)} km`}>
          <Input type="number" value={f.km} onChange={(e) => setF({ ...f, km: e.target.value })} />
        </Field>
        <Field label="Coût estimé">
          <MoneyInput value={f.cost} onChange={(x) => setF({ ...f, cost: x })} />
        </Field>
      </div>
      <Err text={err} />
    </Modal>
  )
}

// ---------- Dépense ----------
export function ExpenseForm({ open, onClose, vehicles, vehicleId }: { open: boolean; onClose: () => void; vehicles: Asset[]; vehicleId?: string }) {
  const { addExpense } = useStore()
  const { run, err } = useRun()
  const [f, setF] = useState({ assetId: vehicleId ?? vehicles[0]?.id ?? '', category: 'Carburant' as ExpenseCategory, supplier: '', quantity: '', unitPrice: '675', amount: '', date: toInputDate(todayIso()), invoiceRef: '', description: '' })
  const fuel = f.category === 'Carburant'
  const amount = fuel ? (Number(f.quantity) || 0) * (Number(f.unitPrice) || 0) : Number(f.amount) || 0
  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Enregistrer une dépense"
      subtitle="La dépense est imputée à votre organisation."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" onClick={() => run(addExpense({ assetId: f.assetId, category: f.category, supplier: f.supplier || '—', quantity: fuel ? Number(f.quantity) : undefined, unitPrice: fuel ? Number(f.unitPrice) : undefined, amount, date: fromInputDate(f.date), status: 'attente', receipt: !!f.invoiceRef, invoiceRef: f.invoiceRef || '—', description: f.description || f.category }), onClose)}>
            Enregistrer ({fcfa(amount)})
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Véhicule" className="sm:col-span-2">
          <Select value={f.assetId} onChange={(e) => setF({ ...f, assetId: e.target.value })} disabled={!!vehicleId}>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.id} — {assetLabel(v)} ({v.plate})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Catégorie">
          <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as ExpenseCategory })}>
            {EXPENSE_CATEGORIES.filter((c) => c !== 'Réparation').map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Date">
          <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        {fuel ? (
          <>
            <Field label="Litres">
              <Input type="number" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} />
            </Field>
            <Field label="Prix au litre (FCFA)">
              <Input type="number" value={f.unitPrice} onChange={(e) => setF({ ...f, unitPrice: e.target.value })} />
            </Field>
          </>
        ) : (
          <Field label="Montant">
            <MoneyInput value={f.amount} onChange={(x) => setF({ ...f, amount: x })} />
          </Field>
        )}
        <Field label="Fournisseur">
          <Input value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} />
        </Field>
        <Field label="Référence du justificatif">
          <Input value={f.invoiceRef} onChange={(e) => setF({ ...f, invoiceRef: e.target.value })} />
        </Field>
        <Field label="Description">
          <Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
      </div>
      <Err text={err} />
    </Modal>
  )
}

// ---------- Supplément avant travaux (garage) ----------
export function SupplementForm({ open, onClose, repair }: { open: boolean; onClose: () => void; repair: RepairOrder }) {
  const { garageRequestSupplement } = useStore()
  const { run, err } = useRun()
  const [lines, setLines] = useState<QuoteLine[]>([{ ref: '', label: '', qty: 1, unitPrice: 0 }])
  const [labor, setLabor] = useState('')
  const [reason, setReason] = useState('')
  const amount = lines.reduce((t, l) => t + (l.qty || 0) * (l.unitPrice || 0), 0) + (Number(labor) || 0)
  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={`Demander un supplément — ${repair.id}`}
      subtitle="Travaux non prévus au devis : ils ne doivent pas être réalisés avant l’accord du responsable."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" onClick={() => run(garageRequestSupplement(repair.id, { lines, labor: Number(labor) || 0, reason }), onClose)}>
            Demander l’accord ({fcfa(amount)})
          </Button>
        </>
      }
    >
      <Field label="Constat et justification *" hint="Ce que vous avez découvert, et le risque si ce n’est pas fait">
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex. silentblocs fissurés découverts au démontage" />
      </Field>
      <div className="mt-4">
        <Section title="Pièces supplémentaires">
          <LinesEditor lines={lines} onChange={setLines} />
        </Section>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="Main-d’œuvre supplémentaire">
          <MoneyInput value={labor} onChange={setLabor} />
        </Field>
        <div className="rounded-md bg-slate-50 px-3 py-2 text-sm ring-1 ring-line ring-inset sm:col-span-2">
          <div className="text-xs text-slate-500">Montant autorisé → nouveau total demandé</div>
          <div className="tnum font-semibold text-slate-900">
            {fcfa(repair.approved ?? 0)} + {fcfa(amount)} = {fcfa((repair.approved ?? 0) + amount)}
          </div>
        </div>
      </div>
      <Err text={err} />
    </Modal>
  )
}

// ---------- Remise en service documentée ----------
export function LiftImmobilisationModal({ open, onClose, vehicle }: { open: boolean; onClose: () => void; vehicle: Asset }) {
  const { state, liftImmobilisation } = useStore()
  const { run, err } = useRun()
  const incidents = state.incidents.filter((i) => i.assetId === vehicle.id && i.status !== 'clos')
  const [resolution, setResolution] = useState('')
  const [ins, setIns] = useState(() => emptyInspection(vehicle.mileage))
  const [close, setClose] = useState<string[]>([])
  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={`Remise en service — ${vehicle.id}`}
      subtitle={vehicle.safetyHold ? `Interdit de circulation depuis le ${fmtDate(vehicle.safetyHold.since)} : ${vehicle.safetyHold.reason}` : 'Contrôle avant la levée de l’immobilisation'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="success" disabled={!inspectionComplete(ins)} onClick={() => run(liftImmobilisation(vehicle.id, { resolution, inspection: ins, closeIncidentIds: close }), onClose)}>
            Remettre en service
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Résolution *" hint="Ce qui a été fait (réparation, remplacement, expertise…) et par qui : conservé dans le journal">
          <Textarea value={resolution} onChange={(e) => setResolution(e.target.value)} />
        </Field>
        {incidents.length > 0 && (
          <Section title="Incidents ouverts à clôturer avec cette résolution">
            <div className="divide-y divide-line rounded-md border border-line">
              {incidents.map((i) => (
                <label key={i.id} className="flex cursor-pointer items-start gap-3 px-3 py-2.5 hover:bg-slate-50">
                  <input type="checkbox" className="mt-1" checked={close.includes(i.id)} onChange={(e) => setClose((x) => (e.target.checked ? [...x, i.id] : x.filter((y) => y !== i.id)))} />
                  <span className="min-w-0 text-sm">
                    <span className="font-medium text-slate-800">
                      {i.id} · {i.type}
                    </span>{' '}
                    {i.severity === 'grave' && <Badge tone="red">Grave : clôture obligatoire</Badge>}
                    <span className="block text-xs text-slate-500">{i.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </Section>
        )}
        <Section title="Contrôle de remise en service (six points)">
          <InspectionFields value={ins} onChange={setIns} minKm={vehicle.mileage} />
        </Section>
      </div>
      <Err text={err} />
    </Modal>
  )
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{title}</h4>
        {action}
      </div>
      {children}
    </div>
  )
}
