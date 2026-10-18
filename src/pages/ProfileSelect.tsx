import { useNavigate } from 'react-router-dom'
import { ArrowRight, Building2, Car, KeyRound, Landmark, RotateCcw, ShieldCheck, Wrench, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Role } from '../data/types'
import { DEMO_PROFILES, SCENARIO_VEHICLE } from '../data/demoData'
import { ROLE_META } from '../lib/access'
import { garageName, orgFull } from '../lib/selectors'
import { useStore } from '../store/store'
import { useToast } from '../components/toast'
import { grantLabel } from '../components/Layout'
import { Button } from '../components/ui'

const ICON: Record<Role, LucideIcon> = { centrale: Landmark, proprietaire: Building2, beneficiaire: Users, chauffeur: Car, garage: Wrench, admin: KeyRound }

/** Parcours de démonstration en 15 étapes, à travers les profils. */
export const SCENARIO: { role: Role; text: string }[] = [
  { role: 'centrale', text: `Ouvrir la fiche de ${SCENARIO_VEHICLE} (Parc automobile) : propriétaire MI, aucune affectation en cours.` },
  { role: 'proprietaire', text: `Sur la fiche ${SCENARIO_VEHICLE}, « Proposer une affectation » à la DRE-CN (délégation de devis, réception des travaux par le bénéficiaire).` },
  { role: 'beneficiaire', text: 'Organisations et affectations : accepter la proposition, puis réaliser l’état des lieux de remise.' },
  { role: 'beneficiaire', text: `Sur la fiche ${SCENARIO_VEHICLE}, désigner Boukary Compaoré comme chauffeur autorisé.` },
  { role: 'chauffeur', text: `Choisir ${SCENARIO_VEHICLE}, faire l’inspection avant départ, puis démarrer le déplacement.` },
  { role: 'chauffeur', text: 'Terminer le déplacement avec un kilométrage de retour cohérent (un kilométrage inférieur au départ est refusé).' },
  { role: 'chauffeur', text: 'Déclarer une panne, avec photo facultative.' },
  { role: 'beneficiaire', text: 'Voir l’incident et la demande de réparation, puis la confier au Garage Wendpanga.' },
  { role: 'garage', text: 'Réceptionner le véhicule, saisir le diagnostic, puis un devis détaillé (pièces, main-d’œuvre, délai) et le soumettre.' },
  { role: 'beneficiaire', text: 'Approuver le devis (dans la limite de la délégation ; au-delà, seul le propriétaire peut approuver).' },
  { role: 'garage', text: 'Démarrer les travaux, puis déclarer les travaux terminés avec une facture supérieure au devis.' },
  { role: 'beneficiaire', text: 'Le dépassement est signalé avec son montant : la réception est bloquée tant qu’il n’est pas validé.' },
  { role: 'proprietaire', text: 'Ordres de réparation : valider le dépassement (validation complémentaire) — ou le contester. Le bénéficiaire ne le peut que si le montant facturé reste dans sa délégation.' },
  { role: 'beneficiaire', text: 'Réceptionner les travaux : le dossier est clôturé et le véhicule est remis en service.' },
  { role: 'centrale', text: `Fiche ${SCENARIO_VEHICLE} : historique complet (affectation, déplacement, panne, devis, facture, coûts, journal).` },
]

export default function ProfileSelect() {
  const { state, login, reset } = useStore()
  const toast = useToast()
  const nav = useNavigate()
  const open = (p: (typeof DEMO_PROFILES)[number]) => {
    login({ userId: p.userId, role: p.role, orgId: p.orgId, garageId: p.garageId })
    nav(ROLE_META[p.role].home)
  }
  return (
    <div className="min-h-full bg-canvas">
      <header className="bg-ink-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between lg:px-6">
          <div>
            <div className="text-xs font-semibold tracking-widest text-slate-300 uppercase">FLEETWISE · démonstration V2</div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Choisissez un profil de démonstration</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-300">Six profils partagent les mêmes données fictives. Chacun dispose de son propre tableau de bord, de son menu et de ses droits : une action réalisée dans un espace est immédiatement visible dans les autres.</p>
          </div>
          <Button
            icon={RotateCcw}
            className="self-start bg-white/10 text-white hover:bg-white/20 sm:self-auto"
            variant="ghost"
            onClick={() => {
              reset()
              toast.success('Données de démonstration réinitialisées')
            }}
          >
            Réinitialiser les données
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 lg:px-6">
        <div className="mb-5 flex items-start gap-2.5 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-600/20 ring-inset">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          <div>
            <strong>Simulation de profils, sans authentification réelle.</strong> Les organisations, personnes, véhicules et montants sont fictifs. En production, les comptes seraient authentifiés et les autorisations appliquées par le serveur.
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_PROFILES.map((p) => {
            const u = state.users.find((x) => x.id === p.userId)
            const Icon = ICON[p.role]
            const m = ROLE_META[p.role]
            const current = state.session?.userId === p.userId && state.session.role === p.role
            return (
              <button key={p.role} onClick={() => open(p)} className="group flex flex-col rounded-lg border border-line bg-white p-4 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:border-brand-500/50 hover:shadow-md">
                <div className="flex items-center gap-3">
                  <div className="grid size-10 place-items-center rounded-md bg-ink-900 text-white">
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Profil {m.letter}</div>
                    <div className="text-sm leading-tight font-semibold text-slate-900">{m.label}</div>
                  </div>
                </div>
                <div className="mt-3 text-sm text-slate-700">
                  <span className="font-medium">{u?.name}</span> · {u?.title}
                </div>
                <div className="text-xs text-slate-500">{p.garageId ? garageName(state, p.garageId) : p.orgId ? orgFull(state, p.orgId) : 'Plateforme FLEETWISE'}</div>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-500">{m.description}</p>
                {u && u.roles.length > 1 && <div className="mt-2 text-[11px] text-indigo-600">Compte multi-rôles : {u.roles.map((g) => grantLabel(state, g)).join(' · ')}</div>}
                <div className="mt-3 flex items-center gap-1 text-sm font-medium text-brand-600 group-hover:underline">
                  {current ? 'Reprendre ce profil' : 'Ouvrir ce profil'} <ArrowRight className="size-4" />
                </div>
              </button>
            )
          })}
        </div>

        <section className="mt-8 rounded-lg border border-line bg-white">
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Parcours de démonstration conseillé (15 étapes)</h2>
            <p className="text-xs text-slate-500">À dérouler en changeant de profil. Il fonctionne sans modification du code ; « Réinitialiser les données » le remet à zéro.</p>
          </div>
          <ol className="divide-y divide-line">
            {SCENARIO.map((st, i) => (
              <li key={i} className="flex items-start gap-3 px-4 py-2.5 text-sm">
                <span className="tnum mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600">{i + 1}</span>
                <span className="w-28 shrink-0 text-xs font-medium text-slate-500 sm:w-36">
                  {ROLE_META[st.role].letter} · {ROLE_META[st.role].short}
                </span>
                <span className="min-w-0 text-slate-700">{st.text}</span>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  )
}
