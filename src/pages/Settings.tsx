import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { clsx } from 'clsx'
import { Building2, Check, Database, HardHat, ImagePlus, Landmark, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react'
import type { ProfileId } from '../data/types'
import { PROFILES } from '../data/demoData'
import { useStore } from '../store/store'
import { useToast } from '../components/toast'
import { Badge, Button, Card, CardHeader, Field, Input, PageHeader } from '../components/ui'
import { ConfirmModal } from '../components/common'
import { Welcome } from '../components/Welcome'
import { fcfa, num } from '../lib/format'
import { PHOTOS, PHOTO_CREDITS } from '../lib/photos'

const PROFILE_META: Record<ProfileId, { icon: typeof Landmark; label: string; context: string }> = {
  A: { icon: Landmark, label: 'Administration publique', context: 'Parc automobile de l’État : véhicules affectés aux ministères, antennes régionales, immobilisations de longue durée à examiner pour réforme, contrôle documentaire et traçabilité des dépenses publiques.' },
  B: { icon: Building2, label: 'Entreprise privée', context: 'Maîtrise des coûts, disponibilité et rentabilité des véhicules, maintenance, conducteurs et chantiers.' },
  C: { icon: HardHat, label: 'Agence de travaux routiers', context: 'Engins de terrassement et de bitumage répartis par brigade régionale : bulldozers, niveleuses, pelles, compacteurs, finisseurs, camions-bennes, citernes et porte-chars ; heures moteur, carburant et maintenance.' },
}

export default function SettingsPage() {
  const { state, setProfile, reset, updateSettings } = useStore()
  const toast = useToast()
  const nav = useNavigate()
  const file = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(state.settings.orgName)
  const [type, setType] = useState(state.settings.orgType)
  const [pending, setPending] = useState<ProfileId | null>(null)
  const [resetting, setResetting] = useState(false)
  const [welcome, setWelcome] = useState(false)
  const current = state.settings.profile

  const onLogo = (f?: File) => {
    if (!f) return
    if (!f.type.startsWith('image/')) return toast.error('Choisissez une image (PNG, JPG ou SVG).')
    if (f.size > 400_000) return toast.error('Image trop lourde : 400 Ko maximum pour un stockage local.')
    const reader = new FileReader()
    reader.onload = () => {
      updateSettings({ logo: String(reader.result) })
      toast.success('Logo enregistré localement dans ce navigateur')
    }
    reader.readAsDataURL(f)
  }

  return (
    <>
      <PageHeader
        title="Paramètres de démonstration"
        description="Adaptez la démonstration au prospect : profil d’organisation, nom, logo et remise à zéro des données."
        actions={<Button onClick={() => setWelcome(true)}>Afficher l’écran d’accueil</Button>}
      />
      {welcome && <Welcome onClose={() => setWelcome(false)} />}

      <Card>
        <CardHeader title="Profil de démonstration" subtitle="Chaque profil charge son propre jeu de données fictives : actifs, catégories, sites, dépenses et indicateurs." />
        <div className="grid grid-cols-1 gap-3 p-4 lg:grid-cols-3">
          {(Object.keys(PROFILES) as ProfileId[]).map((p) => {
            const cfg = PROFILES[p]
            const meta = PROFILE_META[p]
            const active = p === current
            return (
              <button key={p} onClick={() => !active && setPending(p)} className={clsx('flex flex-col rounded-lg border p-4 text-left transition', active ? 'border-brand-500 bg-brand-50/60 ring-2 ring-brand-500/20' : 'border-line hover:border-brand-500/40 hover:bg-slate-50')}>
                <div className="flex items-start justify-between gap-2">
                  <span className="grid size-9 place-items-center rounded-md bg-white text-ink-800 ring-1 ring-line">
                    <meta.icon className="size-4.5" />
                  </span>
                  {active ? <Badge tone="green">Profil actif</Badge> : <Badge>Profil {p}</Badge>}
                </div>
                <div className="mt-3 text-sm font-semibold text-slate-900">
                  {p} — {cfg.orgName}
                </div>
                <div className="text-xs text-slate-500">{meta.label}</div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{meta.context}</p>
                <div className="tnum mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs text-slate-600">
                  <span>
                    <strong className="text-slate-900">{num(cfg.vehicles)}</strong> véhicules
                  </span>
                  <span>
                    <strong className="text-slate-900">{num(cfg.equipments)}</strong> équipements
                  </span>
                  <span>Carburant ≈ {fcfa(cfg.fuelTarget)}</span>
                  <span>Maintenance ≈ {fcfa(cfg.maintenanceTarget)}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {cfg.highlights.map((h) => (
                    <span key={h} className="rounded bg-white px-1.5 py-0.5 text-[11px] text-slate-600 ring-1 ring-line">
                      {h}
                    </span>
                  ))}
                </div>
              </button>
            )
          })}
        </div>
        <p className="border-t border-line px-4 py-3 text-xs text-slate-500">
          Ces profils sont des scénarios de démonstration. Ils ne signifient pas que les organisations citées ont adopté ou approuvé le produit.
        </p>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Identité de l’organisation" subtitle="Affichée dans l’en-tête et sur le tableau de bord" />
          <div className="space-y-4 p-4">
            <Field label="Nom de l’organisation">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Type d’organisation">
              <Input value={type} onChange={(e) => setType(e.target.value)} list="org-types" />
              <datalist id="org-types">
                {['Organisation publique', 'Entreprise privée', 'Organisation de chantier', 'ONG', 'Transporteur'].map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </Field>
            <div className="flex justify-end">
              <Button
                variant="primary"
                icon={Check}
                disabled={!name.trim() || (name === state.settings.orgName && type === state.settings.orgType)}
                onClick={() => {
                  updateSettings({ orgName: name.trim(), orgType: type.trim() })
                  toast.success('Identité de l’organisation mise à jour')
                }}
              >
                Enregistrer
              </Button>
            </div>
            <div className="border-t border-line pt-4">
              <div className="mb-2 text-xs font-medium text-slate-600">Logo</div>
              <div className="flex items-center gap-3">
                {state.settings.logo ? <img src={state.settings.logo} alt="Logo de l’organisation" className="size-14 rounded-md object-contain ring-1 ring-line" /> : <div className="grid size-14 place-items-center rounded-md bg-slate-100 text-xs text-slate-400">Aucun</div>}
                <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => onLogo(e.target.files?.[0])} />
                <Button icon={ImagePlus} onClick={() => file.current?.click()}>
                  Choisir un fichier
                </Button>
                {state.settings.logo && (
                  <Button
                    variant="ghost"
                    icon={Trash2}
                    onClick={() => {
                      updateSettings({ logo: undefined })
                      toast.success('Logo retiré, initiales affichées')
                    }}
                  >
                    Retirer
                  </Button>
                )}
              </div>
              <p className="mt-2 text-[11px] text-slate-400">Le fichier reste dans ce navigateur (stockage local) ; il n’est envoyé nulle part.</p>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Données de démonstration" />
          <div className="space-y-4 p-4 text-sm text-slate-600">
            <div className="flex gap-3">
              <Database className="mt-0.5 size-4 shrink-0 text-slate-400" />
              <p>
                Les données sont fictives et générées localement. Vos manipulations (ordres, dépenses, missions…) sont conservées dans le stockage local du navigateur et survivent au rechargement de la page.
              </p>
            </div>
            <div className="flex gap-3">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-slate-400" />
              <p>Aucune authentification, aucun serveur, aucune donnée personnelle réelle et aucun envoi externe.</p>
            </div>
            <div className="tnum grid grid-cols-3 gap-2 rounded-md bg-slate-50 p-3 text-center text-xs">
              <div>
                <div className="text-base font-semibold text-slate-900">{num(state.assets.length)}</div>actifs
              </div>
              <div>
                <div className="text-base font-semibold text-slate-900">{num(state.expenses.length)}</div>dépenses
              </div>
              <div>
                <div className="text-base font-semibold text-slate-900">{num(state.repairs.length)}</div>ordres
              </div>
            </div>
            <Button variant="danger" icon={RotateCcw} onClick={() => setResetting(true)}>
              Réinitialiser les données du profil {current}
            </Button>
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader title="Crédits photographiques" subtitle="Photos d’illustration de modèles équivalents, issues de Wikimedia Commons sous licences libres, détourées et placées sur fond blanc pour la démonstration. Les photos dérivées sont diffusées sous la même licence." />
        <ul className="grid grid-cols-1 gap-px bg-line sm:grid-cols-2 xl:grid-cols-3">
          {Object.entries(PHOTO_CREDITS)
            .filter(([k]) => PHOTOS[k])
            .map(([k, c]) => (
              <li key={k} className="flex min-w-0 items-center gap-3 bg-white px-4 py-2.5">
                <img src={PHOTOS[k]} alt="" className="h-10 w-14 shrink-0 rounded object-contain ring-1 ring-line" loading="lazy" />
                <span className="min-w-0 text-xs text-slate-600">
                  <span className="block truncate font-medium text-slate-800" title={c.file}>
                    {c.file}
                  </span>
                  <span className="block truncate">
                    {c.author} · {c.license} ·{' '}
                    <a href={c.source} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">
                      source
                    </a>
                  </span>
                </span>
              </li>
            ))}
        </ul>
      </Card>

      <ConfirmModal
        open={!!pending}
        onClose={() => setPending(null)}
        title={`Charger le profil ${pending ?? ''}`}
        confirmLabel="Charger le profil"
        onConfirm={() => {
          if (!pending) return
          setProfile(pending)
          setName(PROFILES[pending].orgName)
          setType(PROFILES[pending].orgType)
          toast.success(`Profil « ${PROFILES[pending].orgName} » chargé`)
          nav('/')
        }}
      >
        Le jeu de données actuel et vos modifications seront remplacés par les données du profil « {pending && PROFILES[pending].orgName} ».
      </ConfirmModal>
      <ConfirmModal
        open={resetting}
        onClose={() => setResetting(false)}
        danger
        title="Réinitialiser la démonstration"
        confirmLabel="Réinitialiser"
        onConfirm={() => {
          reset()
          setName(PROFILES[current].orgName)
          setType(PROFILES[current].orgType)
          toast.success('Données de démonstration réinitialisées')
        }}
      >
        Toutes les opérations saisies pendant la démonstration seront effacées et les données initiales du profil {current} rechargées.
      </ConfirmModal>
    </>
  )
}
