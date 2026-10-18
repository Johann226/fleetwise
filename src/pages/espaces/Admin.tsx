import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Building2, Check, KeyRound, Plus, RotateCcw, ShieldCheck, Users, Warehouse, X } from 'lucide-react'
import type { Role, RoleGrant } from '../../data/types'
import { useStore } from '../../store/store'
import type { Result } from '../../store/store'
import { useToast } from '../../components/toast'
import { Badge, Button, Card, CardHeader, Field, Input, Kpi, Modal, PageHeader, Select, Textarea } from '../../components/ui'
import { ConfirmModal } from '../../components/common'
import { grantLabel } from '../../components/Layout'
import { fmtDateTime, num } from '../../lib/format'
import { ROLE_META } from '../../lib/access'
import { PHOTO_CREDITS } from '../../lib/photos'
import { orgName } from '../../lib/selectors'

type Section = 'home' | 'orgs' | 'users' | 'garages' | 'access' | 'demo'

export default function Admin({ section }: { section: Section }) {
  return section === 'home' ? <Home /> : section === 'orgs' ? <Orgs /> : section === 'users' ? <UsersPage /> : section === 'garages' ? <GaragesAdmin /> : section === 'access' ? <Access /> : <Demo />
}

function useAct() {
  const toast = useToast()
  return (r: Result) => {
    toast.result(r)
    return r.ok
  }
}

function Home() {
  const { state } = useStore()
  const nav = useNavigate()
  const log = state.audit.filter((e) => ['compte', 'organisation', 'garage', 'acces'].includes(e.entity) && !e.action.includes('profil de démonstration') && !e.action.includes('Changement de contexte')).slice(-12).reverse()
  return (
    <>
      <PageHeader title="Administration de la plateforme" description="Organisations, comptes et rôles, garages enregistrés, autorisations et paramètres. Ce profil n’a pas d’accès par défaut aux données métier des organisations." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Building2} label="Organisations" value={num(state.organizations.length)} hint={`${state.organizations.filter((o) => !o.active).length} désactivée(s)`} onClick={() => nav('/admin/organisations')} />
        <Kpi icon={Users} tone="blue" label="Comptes" value={num(state.users.length)} hint={`${state.users.filter((u) => u.roles.length > 1).length} multi-rôles`} onClick={() => nav('/admin/comptes')} />
        <Kpi icon={Warehouse} tone="orange" label="Garages" value={num(state.garages.length)} hint={`${state.garages.filter((g) => !g.validated).length} à valider`} onClick={() => nav('/admin/garages')} />
        <Kpi icon={KeyRound} tone="indigo" label="Accès exceptionnels ouverts" value={num(state.exceptionalAccess.length)} onClick={() => nav('/admin/autorisations')} />
      </div>
      <Card className="mt-4">
        <CardHeader title="Journal d’administration" subtitle="Comptes, organisations, garages et accès exceptionnels" />
        <ul className="divide-y divide-line">
          {log.map((e) => (
            <li key={e.id} className="px-4 py-2.5 text-sm">
              <div className="text-slate-700">{e.action}</div>
              <div className="text-xs text-slate-400">
                {fmtDateTime(e.date)} · {e.userName}
                {e.reason && ` · motif : ${e.reason}`}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}

function Orgs() {
  const { state, addOrganization, toggleOrganization } = useStore()
  const act = useAct()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ name: '', short: '', type: 'administration' as 'administration' | 'agence' | 'collectivite', city: '' })
  const TYPE = { centrale: 'Direction centrale', administration: 'Administration', agence: 'Agence ou établissement public', collectivite: 'Collectivité territoriale' }
  return (
    <>
      <PageHeader
        title="Organisations"
        description="Organisations propriétaires ou bénéficiaires de véhicules (fictives)."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setOpen(true)}>
            Ajouter une organisation
          </Button>
        }
      />
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-slate-50/70 text-left text-xs text-slate-500">
                <th className="px-4 py-2 font-medium">Organisation</th>
                <th className="px-4 py-2 font-medium">Type</th>
                <th className="px-4 py-2 font-medium">Ville</th>
                <th className="px-4 py-2 text-right font-medium">Véhicules</th>
                <th className="px-4 py-2 text-right font-medium">Comptes</th>
                <th className="px-4 py-2 font-medium">Statut</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {state.organizations.map((o) => (
                <tr key={o.id} className="border-b border-line/70 last:border-0">
                  <td className="px-4 py-2.5">
                    <span className="font-medium text-slate-800">{o.short}</span> <span className="text-slate-500">{o.name}</span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{TYPE[o.type]}</td>
                  <td className="px-4 py-2.5 text-slate-600">{o.city}</td>
                  <td className="tnum px-4 py-2.5 text-right">{state.assets.filter((v) => v.ownerOrgId === o.id).length}</td>
                  <td className="tnum px-4 py-2.5 text-right">{state.users.filter((u) => u.roles.some((g) => g.orgId === o.id)).length}</td>
                  <td className="px-4 py-2.5">{o.active ? <Badge tone="green">Active</Badge> : <Badge tone="gray">Désactivée</Badge>}</td>
                  <td className="px-4 py-2.5 text-right">
                    {o.type !== 'centrale' && (
                      <Button size="sm" variant="ghost" onClick={() => act(toggleOrganization(o.id))}>
                        {o.active ? 'Désactiver' : 'Réactiver'}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Ajouter une organisation"
        footer={
          <Button variant="primary" onClick={() => act(addOrganization(f)) && setOpen(false)}>
            Enregistrer
          </Button>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Nom *" className="sm:col-span-2">
            <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Sigle *">
            <Input value={f.short} onChange={(e) => setF({ ...f, short: e.target.value })} />
          </Field>
          <Field label="Ville">
            <Input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
          </Field>
          <Field label="Type" className="sm:col-span-2">
            <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as typeof f.type })}>
              <option value="administration">Administration</option>
              <option value="agence">Agence ou établissement public</option>
              <option value="collectivite">Collectivité territoriale</option>
            </Select>
          </Field>
        </div>
      </Modal>
    </>
  )
}

const ROLES: Role[] = ['centrale', 'proprietaire', 'beneficiaire', 'chauffeur', 'garage', 'admin']

function GrantPicker({ value, onChange }: { value: RoleGrant; onChange: (g: RoleGrant) => void }) {
  const { state } = useStore()
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field label="Rôle">
        <Select value={value.role} onChange={(e) => onChange({ role: e.target.value as Role, orgId: e.target.value === 'centrale' ? 'ORG-CEN' : undefined })}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_META[r].letter} · {ROLE_META[r].label}
            </option>
          ))}
        </Select>
      </Field>
      {value.role === 'garage' ? (
        <Field label="Garage">
          <Select value={value.garageId ?? ''} onChange={(e) => onChange({ ...value, garageId: e.target.value })}>
            <option value="">Choisir…</option>
            {state.garages.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
      ) : value.role !== 'admin' ? (
        <Field label="Organisation">
          <Select value={value.orgId ?? ''} onChange={(e) => onChange({ ...value, orgId: e.target.value })}>
            <option value="">Choisir…</option>
            {state.organizations.filter((o) => (value.role === 'centrale' ? o.type === 'centrale' : o.active)).map((o) => (
              <option key={o.id} value={o.id}>
                {o.short} — {o.name}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
    </div>
  )
}

function UsersPage() {
  const { state, addUser, setUserRole, toggleUser } = useStore()
  const act = useAct()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [roleFor, setRoleFor] = useState<string>()
  const [f, setF] = useState({ name: '', title: '', phone: '' })
  const [grant, setGrant] = useState<RoleGrant>({ role: 'chauffeur' })
  const list = state.users.filter((u) => !q.trim() || [u.name, u.title].some((x) => x.toLowerCase().includes(q.trim().toLowerCase())))
  return (
    <>
      <PageHeader
        title="Comptes et rôles"
        description="Un compte peut cumuler plusieurs rôles (par exemple responsable et chauffeur) : l’utilisateur choisit son contexte et seuls les droits du rôle actif s’appliquent."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
            Créer un compte
          </Button>
        }
      />
      <Card>
        <div className="border-b border-line p-3">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un compte…" className="sm:w-72" />
        </div>
        <ul className="divide-y divide-line">
          {list.map((u) => (
            <li key={u.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-slate-800">
                  {u.name} {!u.active && <Badge tone="gray">Désactivé</Badge>}
                </div>
                <div className="text-xs text-slate-500">
                  {u.id} · {u.title} · {u.phone}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {u.roles.map((g) => (
                    <span key={`${g.role}${g.orgId}${g.garageId}`} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                      {grantLabel(state, g)}
                      {u.roles.length > 1 && (
                        <button onClick={() => act(setUserRole(u.id, g, false))} className="text-slate-400 hover:text-red-600" aria-label="Retirer ce rôle">
                          <X className="size-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" icon={Plus} onClick={() => setRoleFor(u.id)}>
                  Rôle
                </Button>
                <Button size="sm" variant="ghost" onClick={() => act(toggleUser(u.id))}>
                  {u.active ? 'Désactiver' : 'Réactiver'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Créer un compte"
        subtitle="Compte fictif : aucune invitation n’est envoyée"
        footer={
          <Button variant="primary" onClick={() => act(addUser({ ...f, grant })) && setAdding(false)}>
            Créer
          </Button>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Nom complet *">
              <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </Field>
            <Field label="Fonction">
              <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
            </Field>
            <Field label="Téléphone">
              <Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            </Field>
          </div>
          <GrantPicker value={grant} onChange={setGrant} />
        </div>
      </Modal>
      <Modal
        open={!!roleFor}
        onClose={() => setRoleFor(undefined)}
        title="Ajouter un rôle"
        subtitle={state.users.find((u) => u.id === roleFor)?.name}
        footer={
          <Button variant="primary" onClick={() => act(setUserRole(roleFor!, grant, true)) && setRoleFor(undefined)}>
            Ajouter
          </Button>
        }
      >
        <GrantPicker value={grant} onChange={setGrant} />
      </Modal>
    </>
  )
}

function GaragesAdmin() {
  const { state, setGarage } = useStore()
  const act = useAct()
  const orgs = state.organizations.filter((o) => o.active)
  return (
    <>
      <PageHeader title="Garages enregistrés" description="Validation des prestataires et organisations pour lesquelles chacun est autorisé. Un garage non validé ne peut recevoir aucun dossier." />
      <div className="space-y-3">
        {state.garages.map((g) => (
          <Card key={g.id} className="p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="font-semibold text-slate-900">
                  {g.name} {g.validated ? <Badge tone="green">Validé</Badge> : <Badge tone="orange">Non validé</Badge>}
                </div>
                <div className="text-xs text-slate-500">
                  {g.location} · {g.specialties.join(', ')}
                </div>
              </div>
              <Button size="sm" variant={g.validated ? 'danger' : 'success'} icon={g.validated ? X : Check} onClick={() => act(setGarage(g.id, { validated: !g.validated }))}>
                {g.validated ? 'Suspendre' : 'Valider'}
              </Button>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
              {orgs.map((o) => (
                <label key={o.id} className="flex items-center gap-1.5 text-sm text-slate-700">
                  <input type="checkbox" checked={g.authorizedOrgIds.includes(o.id)} onChange={(e) => act(setGarage(g.id, { authorizedOrgIds: e.target.checked ? [...g.authorizedOrgIds, o.id] : g.authorizedOrgIds.filter((x) => x !== o.id) }))} />
                  {o.short}
                </label>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </>
  )
}

const MATRIX: [string, Role[]][] = [
  ['Voir tout le parc (toutes organisations)', ['centrale']],
  ['Enregistrer un véhicule, saisir le code d’inventaire', ['proprietaire']],
  ['Générer ou régénérer le QR code', ['proprietaire', 'centrale']],
  ['Proposer une affectation', ['proprietaire']],
  ['Accepter ou refuser une affectation, état des lieux', ['beneficiaire']],
  ['Désigner le responsable local et les chauffeurs', ['beneficiaire', 'proprietaire']],
  ['Inspection avant départ, déplacements', ['chauffeur']],
  ['Déclarer une panne ou un incident', ['chauffeur', 'beneficiaire', 'proprietaire']],
  ['Confier une réparation à un garage autorisé', ['beneficiaire', 'proprietaire']],
  ['Diagnostic, devis, demande de supplément, travaux, facture', ['garage']],
  ['Approuver un devis ou un supplément (bénéficiaire : dans sa délégation)', ['proprietaire', 'beneficiaire']],
  ['Réceptionner les travaux (jamais la personne qui a autorisé la dépense)', ['beneficiaire', 'proprietaire']],
  ['Remettre en service un véhicule interdit de circulation (résolution et contrôle)', ['beneficiaire', 'proprietaire']],
  ['Sortie du parc', ['proprietaire']],
  ['Dépenses de l’organisation', ['proprietaire', 'beneficiaire', 'centrale']],
  ['Journal d’activité de son périmètre', ['centrale', 'proprietaire', 'beneficiaire']],
  ['Comptes, rôles, organisations, garages', ['admin']],
]

function Access() {
  const { state, grantExceptionalAccess, revokeExceptionalAccess } = useStore()
  const act = useAct()
  const [vid, setVid] = useState('')
  const [reason, setReason] = useState('')
  const mine = state.exceptionalAccess.filter((x) => x.userId === state.session?.userId)
  return (
    <>
      <PageHeader title="Autorisations" description="Matrice des droits par rôle, appliquée à chaque action par le moteur de la démonstration. En production, ces règles seraient vérifiées côté serveur." />
      <Card>
        <CardHeader title="Matrice des droits" subtitle="✓ : action autorisée (dans le périmètre de l’organisation ; délégation de devis pour le bénéficiaire ; le garage n’approuve jamais)" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-slate-50/70 text-xs text-slate-500">
                <th className="px-4 py-2 text-left font-medium">Action</th>
                {ROLES.map((r) => (
                  <th key={r} className="px-2 py-2 text-center font-medium whitespace-nowrap">
                    {ROLE_META[r].letter} · {ROLE_META[r].short}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MATRIX.map(([label, roles]) => (
                <tr key={label} className="border-b border-line/70 last:border-0">
                  <td className="px-4 py-2 text-slate-700">{label}</td>
                  {ROLES.map((r) => (
                    <td key={r} className="px-2 py-2 text-center">
                      {roles.includes(r) ? <Check className="mx-auto size-4 text-emerald-600" /> : <span className="text-slate-300">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="mt-4">
        <CardHeader title="Accès exceptionnel à une fiche véhicule" subtitle="Lecture seule, motivé et tracé dans le journal (support, audit, enquête)" />
        <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <Field label="Véhicule">
            <Select value={vid} onChange={(e) => setVid(e.target.value)}>
              <option value="">Choisir…</option>
              {state.assets.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.id} — {v.plate} ({orgName(state, v.ownerOrgId)})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Motif (obligatoire)">
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-9" />
          </Field>
          <Button variant="primary" icon={ShieldCheck} onClick={() => act(grantExceptionalAccess(vid, reason)) && setReason('')}>
            Ouvrir l’accès
          </Button>
        </div>
        {mine.length > 0 && (
          <ul className="divide-y divide-line border-t border-line">
            {mine.map((x) => (
              <li key={x.vehicleId + x.date} className="flex flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1 text-sm">
                  <Link to={`/parc/${x.vehicleId}`} className="font-medium text-brand-600 hover:underline">
                    {x.vehicleId}
                  </Link>{' '}
                  <span className="text-xs text-slate-500">
                    ouvert le {fmtDateTime(x.date)} — {x.reason}
                  </span>
                </div>
                <Button size="sm" variant="ghost" onClick={() => act(revokeExceptionalAccess(x.vehicleId))}>
                  Clore l’accès
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}

function Demo() {
  const { state, reset, updateSettings } = useStore()
  const toast = useToast()
  const [confirm, setConfirm] = useState(false)
  return (
    <>
      <PageHeader title="Paramètres de démonstration" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Données" subtitle="Toutes les données sont fictives et conservées dans ce navigateur (localStorage)." />
          <div className="space-y-3 p-4 text-sm text-slate-600">
            <p>
              {num(state.assets.length)} véhicules, {num(state.organizations.length)} organisations, {num(state.users.length)} comptes, {num(state.repairs.length)} dossiers de réparation, {num(state.audit.length)} entrées de journal.
            </p>
            <Field label="Nom de la plateforme">
              <Input value={state.settings.platformName} onChange={(e) => updateSettings({ platformName: e.target.value })} />
            </Field>
            <Button variant="danger" icon={RotateCcw} onClick={() => setConfirm(true)}>
              Réinitialiser toutes les données
            </Button>
          </div>
        </Card>
        <Card>
          <CardHeader title="Crédits photographiques" subtitle="Photos de modèles équivalents (Wikimedia Commons), détourées sur fond blanc, plaques floutées" />
          <ul className="max-h-80 divide-y divide-line overflow-y-auto text-xs">
            {Object.entries(PHOTO_CREDITS).map(([k, c]) => (
              <li key={k} className="px-4 py-2">
                <span className="font-medium text-slate-700">{k}</span> — {c.author} · {c.license} ·{' '}
                <a href={c.source} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">
                  source
                </a>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <ConfirmModal
        open={confirm}
        onClose={() => setConfirm(false)}
        danger
        title="Réinitialiser la démonstration"
        confirmLabel="Réinitialiser"
        onConfirm={() => {
          reset()
          toast.success('Données de démonstration réinitialisées')
        }}
      >
        Toutes les manipulations sont effacées et les données fictives initiales rechargées. Le profil actif est conservé.
      </ConfirmModal>
    </>
  )
}
