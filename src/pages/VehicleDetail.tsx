import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AlertOctagon, ArrowLeft, ArrowLeftRight, Ban, CalendarPlus, CheckCircle2, Gauge, LogOut, Pencil, Printer, RefreshCw, ShieldAlert, UserCheck, Users, Wrench } from 'lucide-react'
import type { Asset } from '../data/types'
import { useStore } from '../store/store'
import type { Result } from '../store/store'
import { AssetThumb, Badge, Button, Card, CardHeader, DL, Empty, Field, Input, Modal, PageHeader, Select, Tabs, Timeline } from '../components/ui'
import { AffBadge, AssetStatusBadge, ConfirmModal, Denied, ExportButton, MaintBadge, QrImage, ReasonModal, RepairBadge, Simulated, Stat } from '../components/common'
import { AffectationActions } from '../components/affectation'
import { AffectationForm, DriversModal, IncidentForm, LiftImmobilisationModal, MaintenanceDoneModal, PlanMaintenanceModal, RepairRequestModal, VehicleForm } from '../components/forms'
import { TaskInbox } from '../components/tasks'
import { vehicleBlockers } from '../lib/workflow'
import { useToast } from '../components/toast'
import { SANDBOX, daysBetween, fcfa, fmtDate, fmtDateTime, num, todayIso } from '../lib/format'
import { ROLE_META, activeAffectation, canSeeVehicle, vehicleRights, visibleAudit, visibleDocuments, visibleExpenses, visibleIncidents, visibleRepairs, visibleTrips } from '../lib/access'
import { DOC_LABEL, DOC_TONE, INSPECTION_LABEL, SEVERITY, VALIDATION_LABEL, VALIDATION_TONE, docStatus, garageName, maintStatus, orgFull, orgName, sum, userName, vehicleMaint } from '../lib/selectors'

type Tab = 'apercu' | 'admin' | 'affectations' | 'deplacements' | 'inspections' | 'maintenance' | 'depenses' | 'documents' | 'journal'

export default function VehicleDetail() {
  const { id } = useParams()
  const { state, regenerateQr, recordMileage, declareImmobilisation, exitFleet, setLocalManager } = useStore()
  const toast = useToast()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [tab, setTab] = useState<Tab>((params.get('onglet') as Tab) || 'apercu')
  const [modal, setModal] = useState<string>()
  const [mnt, setMnt] = useState<string>()
  const sess = state.session!
  const v = state.assets.find((a) => a.id === id)
  const data = useMemo(() => {
    if (!v) return undefined
    return {
      trips: visibleTrips(state, sess).filter((t) => t.vehicleId === v.id).sort((a, b) => b.start.localeCompare(a.start)),
      inspections: state.inspections.filter((i) => i.vehicleId === v.id && (sess.role !== 'chauffeur' || i.userId === sess.userId) && (sess.role !== 'beneficiaire' || i.orgId === sess.orgId || i.kind !== 'depart')).sort((a, b) => b.date.localeCompare(a.date)),
      incidents: visibleIncidents(state, sess).filter((i) => i.assetId === v.id),
      repairs: visibleRepairs(state, sess).filter((r) => r.assetId === v.id).sort((a, b) => b.date.localeCompare(a.date)),
      maintenance: state.maintenance.filter((m) => m.assetId === v.id).sort((a, b) => (b.doneDate ?? b.dueDate ?? '').localeCompare(a.doneDate ?? a.dueDate ?? '')),
      expenses: visibleExpenses(state, sess).filter((e) => e.assetId === v.id).sort((a, b) => b.date.localeCompare(a.date)),
      documents: visibleDocuments(state, sess).filter((d) => d.assetId === v.id),
      affectations: state.affectations.filter((a) => a.vehicleId === v.id && (sess.role !== 'beneficiaire' || a.beneficiaryOrgId === sess.orgId)).sort((a, b) => b.proposedAt.localeCompare(a.proposedAt)),
      journal: (sess.role === 'admin' ? state.audit.filter((e) => e.vehicleId === v.id || e.entityId === v.id) : visibleAudit(state, sess).filter((e) => e.vehicleId === v.id || e.entityId === v.id)).slice().reverse(),
    }
  }, [state, sess, v])

  if (!v || !data) return <Denied text="Véhicule introuvable." />
  if (!canSeeVehicle(state, sess, v)) return <Denied text="Ce véhicule n’est pas dans le périmètre du profil actif." />

  const r = vehicleRights(state, sess, v)
  const role = sess.role
  const aff = activeAffectation(state, v)
  const exceptional = role === 'admin'
  const act = (res: Result) => {
    toast.result(res)
    return res.ok
  }

  const tabs: { id: Tab; label: string; count?: number; show: boolean }[] = [
    { id: 'apercu', label: 'Vue d’ensemble', show: true },
    { id: 'admin', label: 'Informations administratives', show: true },
    { id: 'affectations', label: 'Propriété et affectations', count: data.affectations.length, show: ['centrale', 'proprietaire', 'beneficiaire'].includes(role) },
    { id: 'deplacements', label: 'Déplacements', count: data.trips.length, show: r.trips },
    { id: 'inspections', label: 'Inspections et incidents', count: data.inspections.length + data.incidents.length, show: role !== 'garage' && role !== 'admin' },
    { id: 'maintenance', label: 'Maintenance et réparations', count: data.repairs.length, show: role !== 'chauffeur' && role !== 'admin' },
    { id: 'depenses', label: 'Dépenses et factures autorisées', count: data.expenses.length, show: r.finance },
    { id: 'documents', label: 'Documents', count: data.documents.length, show: ['centrale', 'proprietaire', 'beneficiaire'].includes(role) },
    { id: 'journal', label: 'Journal d’activité', count: data.journal.length, show: r.journal || exceptional },
  ]
  const shown = tabs.filter((t) => t.show)
  const current = shown.some((t) => t.id === tab) ? tab : 'apercu'

  const blockers = vehicleBlockers(state, v).filter((x) => !x.startsWith('Véhicule déjà en mission') && !x.startsWith('Véhicule au garage'))
  const localCandidates = state.users.filter((u) => u.active && u.roles.some((g) => g.orgId === v.holderOrgId && (g.role === 'beneficiaire' || g.role === 'chauffeur')))
  const totalCost = sum(data.expenses.filter((e) => e.status !== 'rejete'))
  const repairCost = data.repairs.filter((x) => x.status === 'cloture').reduce((t, x) => t + (x.invoiced ?? 0), 0)

  return (
    <>
      <div className="mb-3 print:hidden">
        <button onClick={() => nav(-1)} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft className="size-4" /> Retour
        </button>
      </div>
      <PageHeader
        title={`${v.id} · ${v.brand} ${v.model}`}
        description={`${v.plate} · ${v.inventoryCode || 'code d’inventaire non saisi'} · propriétaire : ${orgName(state, v.ownerOrgId)}${v.holderOrgId ? ` · affecté à ${orgName(state, v.holderOrgId)}` : ''}`}
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            {r.proposeAffectation && (
              <Button variant="primary" icon={ArrowLeftRight} onClick={() => setModal('affect')}>
                Proposer une affectation
              </Button>
            )}
            {r.manageOps && (
              <Button icon={Users} onClick={() => setModal('drivers')}>
                Chauffeurs autorisés
              </Button>
            )}
            {(r.manageOps || r.drive) && v.status !== 'sorti' && (
              <Button variant="danger" icon={ShieldAlert} onClick={() => setModal('incident')}>
                Signaler une panne
              </Button>
            )}
          </div>
        }
      />
      {v.safetyHold && (
        <div className="mb-4 flex items-start gap-2 rounded-md bg-red-50 px-3 py-2.5 text-sm text-red-800 ring-1 ring-red-600/25 ring-inset">
          <AlertOctagon className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong>Interdit de circulation</strong> depuis le {fmtDate(v.safetyHold.since)} : {v.safetyHold.reason}. Ce blocage de sécurité ne disparaît ni à la fin d’une mission ni par un changement de statut : il est levé par la réception de la réparation en cause ou par une remise en service documentée.
          </span>
        </div>
      )}
      {!v.safetyHold && v.status !== 'sorti' && (r.manageOps || r.ownerData) && blockers.length > 0 && (
        <div className="mb-4 rounded-md bg-amber-50 px-3 py-2.5 text-sm text-amber-800 ring-1 ring-amber-600/20 ring-inset">
          <strong>Départ impossible pour les chauffeurs :</strong> {blockers.join(' ')}
        </div>
      )}
      {['centrale', 'proprietaire', 'beneficiaire'].includes(role) && <TaskInbox vehicleId={v.id} title="Prochaine action sur ce véhicule" compact />}
      {exceptional && <div className="mb-4 rounded-md bg-indigo-50 px-3 py-2 text-sm text-indigo-800 ring-1 ring-indigo-600/20 ring-inset">Accès exceptionnel de l’administrateur : lecture seule, ouvert avec un motif et tracé dans le journal d’activité.</div>}
      {v.status === 'sorti' && <div className="mb-4 rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700 ring-1 ring-line ring-inset">Véhicule sorti du parc le {fmtDate(v.statusSince)} — {v.statusReason}. Son historique est conservé.</div>}

      <div className="print:hidden">
        <Tabs tabs={shown.map(({ id, label, count }) => ({ id, label, count }))} value={current} onChange={setTab} />
      </div>

      <div className="mt-4">
        {current === 'apercu' && (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-[280px_1fr]">
                <AssetThumb hue={v.hue} category={v.category} photo={v.photo} size="lg" />
                <div className="min-w-0 space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <AssetStatusBadge status={v.status} />
                    {aff ? <AffBadge status={aff.status} /> : <Badge tone="gray">Sans affectation</Badge>}
                    <MaintBadge status={vehicleMaint(v)} />
                  </div>
                  {v.statusReason && v.status !== 'disponible' && v.status !== 'affecte' && (
                    <p className="text-sm text-slate-600">
                      {v.statusReason} — depuis le {fmtDate(v.statusSince)} ({daysBetween(v.statusSince, todayIso())} j)
                    </p>
                  )}
                  <DL
                    cols={3}
                    items={[
                      ['Immatriculation', v.plate],
                      ['Code d’inventaire', v.inventoryCode || '—'],
                      ['Identifiant interne', v.id],
                      ['Organisation propriétaire', orgName(state, v.ownerOrgId)],
                      ['Organisation bénéficiaire', v.holderOrgId ? orgName(state, v.holderOrgId) : '—'],
                      ['Période d’affectation', aff ? `${fmtDate(aff.start)} → ${aff.end ? fmtDate(aff.end) : 'non bornée'}` : '—'],
                      ['Responsable local', userName(state, v.localManagerId)],
                      ['Chauffeur(s) autorisé(s)', v.authorizedDriverIds.length ? v.authorizedDriverIds.map((x) => userName(state, x)).join(', ') : '—'],
                      ['Kilométrage', `${num(v.mileage)} km`],
                      ['Relevé du', fmtDate(v.mileageUpdatedAt)],
                      ['Dernier entretien', fmtDate(v.lastServiceDate)],
                      ['Prochain entretien', v.nextServiceDate || v.nextServiceKm ? `${fmtDate(v.nextServiceDate)}${v.nextServiceKm ? ` ou ${num(v.nextServiceKm)} km` : ''}` : 'Non planifié'],
                    ]}
                  />
                </div>
              </div>
              {(r.manageOps || r.declareImmobilisation || r.exit || r.qr || r.edit) && v.status !== 'sorti' && (
                <div className="flex flex-wrap gap-2 border-t border-line bg-slate-50/50 px-4 py-3 print:hidden">
                  {r.edit && (
                    <Button size="sm" icon={Pencil} onClick={() => setModal('edit')}>
                      Modifier la fiche
                    </Button>
                  )}
                  {r.manageOps && (
                    <Button size="sm" icon={Gauge} onClick={() => setModal('km')}>
                      Relevé kilométrique
                    </Button>
                  )}
                  {r.manageOps && (
                    <Button size="sm" icon={Wrench} onClick={() => setModal('repair')}>
                      Demande de réparation
                    </Button>
                  )}
                  {r.manageOps && (
                    <Button size="sm" icon={CalendarPlus} onClick={() => setModal('plan')}>
                      Planifier un entretien
                    </Button>
                  )}
                  {role === 'beneficiaire' && r.manageOps && (
                    <Button size="sm" icon={UserCheck} onClick={() => setModal('manager')}>
                      Responsable local
                    </Button>
                  )}
                  {!SANDBOX && (
                    <Button size="sm" icon={Printer} onClick={() => window.print()}>
                      Imprimer
                    </Button>
                  )}
                  {r.declareImmobilisation && v.status !== 'immobilise' && !v.safetyHold && (
                    <Button size="sm" variant="danger" icon={Ban} onClick={() => setModal('immo')}>
                      Déclarer une immobilisation
                    </Button>
                  )}
                  {r.declareImmobilisation && (v.status === 'immobilise' || v.safetyHold) && v.status !== 'maintenance' && (
                    <Button size="sm" variant="success" icon={CheckCircle2} onClick={() => setModal('lift')}>
                      Remettre en service
                    </Button>
                  )}
                  {r.exit && (
                    <Button size="sm" variant="danger" icon={LogOut} onClick={() => setModal('exit')}>
                      Sortie du parc
                    </Button>
                  )}
                </div>
              )}
            </Card>
            <div className="space-y-4">
              <Card>
                <CardHeader title="QR code du véhicule" subtitle="Identifie le véhicule ; ne contient aucune donnée confidentielle" />
                <div className="flex items-start gap-4 p-4">
                  <QrImage token={v.qrToken} size={120} />
                  <div className="min-w-0 space-y-2 text-sm">
                    <div>
                      <div className="text-xs text-slate-500">Jeton opaque</div>
                      <div className="font-mono text-xs break-all text-slate-800">{v.qrToken}</div>
                    </div>
                    <p className="text-xs text-slate-500">Le scan ouvre cette fiche, uniquement pour un utilisateur autorisé. {v.revokedQrTokens.length > 0 && `${v.revokedQrTokens.length} ancien(s) code(s) révoqué(s).`}</p>
                    {r.qr && v.status !== 'sorti' && (
                      <Button size="sm" icon={RefreshCw} className="print:hidden" onClick={() => setModal('qr')}>
                        Régénérer
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
              {r.finance && (
                <Card>
                  <CardHeader title="Coûts" subtitle="Dépenses visibles par votre organisation" />
                  <div className="grid grid-cols-2 gap-2 p-4">
                    <Stat label="Total des dépenses" value={fcfa(totalCost)} />
                    <Stat label="Réparations clôturées" value={fcfa(repairCost)} />
                    <Stat label="Coût au km (année)" value={v.mileage ? `${num(totalCost / Math.max(1, data.trips.reduce((t, x) => t + ((x.kmEnd ?? x.kmStart) - x.kmStart), 0) || v.mileage))} FCFA` : '—'} />
                    <Stat label="Réparations ouvertes" value={data.repairs.filter((x) => !['cloture', 'refuse', 'annule'].includes(x.status)).length} tone={data.repairs.some((x) => x.status === 'validation') ? 'orange' : undefined} />
                  </div>
                </Card>
              )}
            </div>
          </div>
        )}

        {current === 'admin' && (
          <Card>
            <CardHeader title="Informations administratives" subtitle={r.ownerData ? 'Données complètes de l’organisation propriétaire' : 'Informations partagées avec votre profil'} />
            <div className="p-4">
              <DL
                cols={3}
                items={[
                  ['Code d’inventaire officiel', v.inventoryCode || '—'],
                  ['Identifiant interne', v.id],
                  ['Immatriculation', v.plate],
                  ['Numéro de châssis (VIN)', v.vin || '—'],
                  ['Marque', v.brand],
                  ['Modèle', v.model],
                  ['Catégorie', v.category],
                  ['Année', String(v.year)],
                  ['Énergie', v.fuel],
                  ['Places', String(v.seats)],
                  ['Couleur', v.color],
                  ['Site de rattachement', v.site],
                  ...(r.ownerData
                    ? ([
                        ['Valeur d’acquisition', fcfa(v.acquisitionValue)],
                        ['Date d’acquisition', fmtDate(v.acquisitionDate)],
                        ['Plan d’entretien', v.serviceIntervalKm || v.serviceIntervalDays ? `${v.serviceIntervalKm ? `${num(v.serviceIntervalKm)} km` : ''}${v.serviceIntervalKm && v.serviceIntervalDays ? ' / ' : ''}${v.serviceIntervalDays ? `${v.serviceIntervalDays} jours` : ''}` : 'Aucune règle'],
                      ] as [string, string][])
                    : []),
                ]}
              />
              {!r.ownerData && <p className="mt-4 text-xs text-slate-500">La valeur d’acquisition et les documents internes restent réservés à l’organisation propriétaire et à la direction centrale.</p>}
            </div>
          </Card>
        )}

        {current === 'affectations' && (
          <Card>
            <CardHeader title={`Propriétaire : ${orgFull(state, v.ownerOrgId)}`} subtitle="Une affectation met le véhicule à disposition sans transférer la propriété. L’historique reste consultable après restitution." action={r.proposeAffectation && <Button size="sm" variant="primary" icon={ArrowLeftRight} onClick={() => setModal('affect')}>Proposer</Button>} />
            {data.affectations.length ? (
              <ul className="divide-y divide-line">
                {data.affectations.map((a) => (
                  <li key={a.id} className="space-y-2 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-800">{a.id}</span>
                      <AffBadge status={a.status} />
                      <span className="text-sm text-slate-600">
                        {orgName(state, a.ownerOrgId)} → {orgName(state, a.beneficiaryOrgId)}
                      </span>
                    </div>
                    <div className="tnum text-xs text-slate-500">
                      Du {fmtDate(a.start)} {a.end ? `au ${fmtDate(a.end)}` : '(sans date de fin)'} · délégation de devis {fcfa(a.delegationMax)} · réception des travaux par le {a.receptionBy === 'beneficiaire' ? 'bénéficiaire' : 'propriétaire'} · proposée par {userName(state, a.proposedBy)} le {fmtDate(a.proposedAt)}
                      {a.decisionAt && ` · ${a.status === 'refusee' ? 'refusée' : 'acceptée'} par ${userName(state, a.decisionBy)} le ${fmtDate(a.decisionAt)}`}
                      {a.decisionReason && ` — « ${a.decisionReason} »`}
                      {a.restitutionReason && ` · restitution : « ${a.restitutionReason} »`}
                      {a.closedAt && ` · clôturée le ${fmtDate(a.closedAt)}`}
                    </div>
                    <p className="text-xs text-slate-500">{a.conditions}</p>
                    <AffectationActions aff={a} />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Aucune affectation" text="Ce véhicule est exploité directement par son organisation propriétaire." />
            )}
          </Card>
        )}

        {current === 'deplacements' && (
          <Card>
            <CardHeader title="Déplacements" subtitle="Kilométrage de départ et de retour, motif et passagers (sans nom)" action={<ExportButton filename={`deplacements-${v.id}`} headers={['N°', 'Chauffeur', 'Organisation', 'Départ', 'Retour', 'Destination', 'Motif', 'Passagers', 'Km départ', 'Km retour', 'Distance']} rows={() => data.trips.map((t) => [t.id, userName(state, t.driverId), orgName(state, t.orgId), fmtDateTime(t.start), fmtDateTime(t.end), t.destination, t.reason, t.passengers, t.kmStart, t.kmEnd ?? '', t.kmEnd ? t.kmEnd - t.kmStart : ''])} />} />
            <TableOrEmpty
              empty="Aucun déplacement enregistré."
              head={['N°', 'Chauffeur', 'Départ', 'Destination et motif', 'Pass.', 'Kilométrage', 'Statut']}
              rows={data.trips.map((t) => [
                t.id,
                <span key="d">
                  {userName(state, t.driverId)}
                  <span className="block text-xs text-slate-400">{orgName(state, t.orgId)}</span>
                </span>,
                fmtDateTime(t.start),
                <span key="m" className="block max-w-72 truncate">
                  {t.destination}
                  <span className="block truncate text-xs text-slate-400">{t.reason}</span>
                </span>,
                t.passengers,
                `${num(t.kmStart)} → ${t.kmEnd !== undefined ? `${num(t.kmEnd)} km (${num(t.kmEnd - t.kmStart)} km)` : '…'}`,
                t.status === 'en_cours' ? <Badge key="s" tone="indigo">En cours</Badge> : <Badge key="s" tone="gray">Terminé</Badge>,
              ])}
            />
          </Card>
        )}

        {current === 'inspections' && (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader title="Inspections et états des lieux" />
              {data.inspections.length ? (
                <ul className="divide-y divide-line">
                  {data.inspections.slice(0, 20).map((i) => {
                    const bad = Object.entries(i.items).filter(([, x]) => x !== 'ok')
                    return (
                      <li key={i.id} className="flex gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-medium text-slate-800">{i.kind === 'depart' ? 'Inspection avant départ' : i.kind === 'remise' ? 'État des lieux de remise' : i.kind === 'remise_service' ? 'Contrôle de remise en service' : 'État des lieux de restitution'}</span>
                            {i.critical ? <Badge tone="red">Défaut critique</Badge> : bad.length ? <Badge tone="orange">{bad.length} anomalie(s)</Badge> : <Badge tone="green">Conforme</Badge>}
                          </div>
                          <div className="text-xs text-slate-500">
                            {fmtDateTime(i.date)} · {userName(state, i.userId)} · {num(i.km)} km{i.fuelLevel ? ` · carburant ${i.fuelLevel}` : ''}
                          </div>
                          {bad.length > 0 && <div className="mt-1 text-xs text-slate-600">{bad.map(([k, x]) => `${INSPECTION_LABEL[k as keyof typeof INSPECTION_LABEL]} : ${x === 'critique' ? 'critique' : 'défaut'}`).join(' · ')}</div>}
                          {i.comment && <div className="mt-0.5 text-xs text-slate-500 italic">« {i.comment} »</div>}
                        </div>
                        {i.photo && <img src={i.photo} alt="Photo de l’anomalie" className="h-14 w-18 shrink-0 rounded object-cover ring-1 ring-line" />}
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <Empty title="Aucune inspection" />
              )}
            </Card>
            <Card>
              <CardHeader title="Incidents et pannes" action={<Link to="/incidents" className="text-xs font-medium text-brand-600 hover:underline">Tous les incidents</Link>} />
              {data.incidents.length ? (
                <ul className="divide-y divide-line">
                  {data.incidents.map((i) => (
                    <li key={i.id} className="flex gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-medium text-slate-800">
                            {i.id} · {i.type}
                          </span>
                          <Badge tone={SEVERITY[i.severity][1]}>{SEVERITY[i.severity][0]}</Badge>
                          <Badge tone={i.status === 'clos' ? 'gray' : i.status === 'ouvert' ? 'red' : 'orange'}>{i.status === 'clos' ? 'Clos' : i.status === 'ouvert' ? 'Ouvert' : 'En traitement'}</Badge>
                        </div>
                        <div className="text-xs text-slate-500">
                          {fmtDateTime(i.date)} · {i.place} · déclaré par {userName(state, i.declaredBy)}
                        </div>
                        <div className="mt-0.5 text-sm text-slate-600">{i.description}</div>
                        {i.repairId && (
                          <Link to={`/reparations/${i.repairId}`} className="text-xs font-medium text-brand-600 hover:underline">
                            Dossier de réparation {i.repairId}
                          </Link>
                        )}
                      </div>
                      {i.photo && <img src={i.photo} alt="Photo jointe" className="h-14 w-18 shrink-0 rounded object-cover ring-1 ring-line" />}
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="Aucun incident" />
              )}
            </Card>
          </div>
        )}

        {current === 'maintenance' && (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader title="Ordres de réparation" subtitle={role === 'garage' ? 'Dossiers confiés à votre garage uniquement' : undefined} action={<ExportButton filename={`reparations-${v.id}`} label="Exporter" headers={['N°', 'Date', 'Description', 'Garage', 'Statut', 'Devis', 'Approuvé', 'Facturé']} rows={() => data.repairs.map((x) => [x.id, fmtDate(x.date), x.description, garageName(state, x.garageId), x.status, x.quote ?? '', x.approved ?? '', x.invoiced ?? ''])} />} />
              {data.repairs.length ? (
                <ul className="divide-y divide-line">
                  {data.repairs.map((x) => (
                    <li key={x.id}>
                      <Link to={`/reparations/${x.id}`} className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-slate-800">{x.id}</span>
                            <RepairBadge status={x.status} />
                          </div>
                          <div className="truncate text-sm text-slate-600">{x.description}</div>
                          <div className="text-xs text-slate-500">
                            {fmtDate(x.date)} · {garageName(state, x.garageId)}
                          </div>
                        </div>
                        <span className="tnum text-sm font-medium text-slate-800">{x.invoiced ? fcfa(x.invoiced) : x.quote ? fcfa(x.quote) : '—'}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="Aucune réparation" />
              )}
            </Card>
            {role !== 'garage' && (
              <Card>
                <CardHeader title="Maintenance préventive" subtitle="Échéances par date et par kilométrage" action={r.manageOps && <Button size="sm" icon={CalendarPlus} onClick={() => setModal('plan')}>Planifier</Button>} />
                {data.maintenance.length ? (
                  <ul className="divide-y divide-line">
                    {data.maintenance.map((m) => {
                      const st = maintStatus(m, v)
                      return (
                        <li key={m.id} className="flex items-center gap-3 px-4 py-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 text-sm">
                              <span className="font-medium text-slate-800">{m.type}</span>
                              <MaintBadge status={st} />
                            </div>
                            <div className="tnum text-xs text-slate-500">{m.status === 'realise' ? `Réalisé le ${fmtDate(m.doneDate)} à ${num(m.doneKm ?? 0)} km · ${fcfa(m.cost)}` : `Échéance ${fmtDate(m.dueDate)}${m.dueKm ? ` ou ${num(m.dueKm)} km` : ''}`}</div>
                          </div>
                          {m.status !== 'realise' && r.manageOps && (
                            <Button size="sm" onClick={() => setMnt(m.id)}>
                              Marquer réalisé
                            </Button>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <Empty title="Aucun entretien planifié" text="Sans règle d’intervalle ni échéance saisie, aucune date n’est calculée." />
                )}
              </Card>
            )}
          </div>
        )}

        {current === 'depenses' && (
          <Card>
            <CardHeader title="Dépenses et factures autorisées" subtitle={role === 'centrale' ? 'Toutes les organisations' : `Dépenses réglées par ${orgName(state, sess.orgId)} uniquement`} action={<ExportButton filename={`depenses-${v.id}`} headers={['N°', 'Date', 'Catégorie', 'Fournisseur', 'Organisation', 'Montant (FCFA)', 'Statut', 'Justificatif']} rows={() => data.expenses.map((e) => [e.id, fmtDate(e.date), e.category, e.supplier, orgName(state, e.orgId), e.amount, VALIDATION_LABEL[e.status], e.invoiceRef])} />} />
            <TableOrEmpty
              empty="Aucune dépense visible pour votre organisation."
              head={['Date', 'Catégorie', 'Fournisseur', 'Payé par', 'Montant', 'Statut']}
              rows={data.expenses.slice(0, 60).map((e) => [fmtDate(e.date), e.category, <span key="s" className="block max-w-56 truncate">{e.supplier}</span>, orgName(state, e.orgId), <span key="m" className="font-medium">{fcfa(e.amount)}</span>, <Badge key="b" tone={VALIDATION_TONE[e.status]}>{VALIDATION_LABEL[e.status]}</Badge>])}
            />
          </Card>
        )}

        {current === 'documents' && (
          <Card>
            <CardHeader title="Documents" subtitle={r.ownerData ? undefined : 'Les documents internes du propriétaire (factures) ne sont pas partagés'} />
            <TableOrEmpty
              empty="Aucun document."
              head={['Document', 'Émis le', 'Expire le', 'Statut']}
              rows={data.documents.map((d) => [d.type, fmtDate(d.issued), fmtDate(d.expires), <Badge key="b" tone={DOC_TONE[docStatus(d)]}>{DOC_LABEL[docStatus(d)]}</Badge>])}
            />
            <div className="px-4 pb-4">
              <Simulated>les fichiers des documents ne sont pas stockés dans la démonstration ; seules leurs métadonnées sont suivies.</Simulated>
            </div>
          </Card>
        )}

        {current === 'journal' && (
          <Card>
            <CardHeader title="Journal d’activité du véhicule" subtitle="Ajout seul : aucune entrée ne peut être modifiée ni supprimée" action={<ExportButton filename={`journal-${v.id}`} headers={['Date', 'Utilisateur', 'Rôle', 'Action', 'Dossier', 'Ancienne valeur', 'Nouvelle valeur', 'Motif']} rows={() => data.journal.map((e) => [fmtDateTime(e.date), e.userName, e.role === 'systeme' ? 'Système' : ROLE_META[e.role].short, e.action, e.entityId, e.before ?? '', e.after ?? '', e.reason ?? ''])} />} />
            <div className="p-4">
              <Timeline items={data.journal.slice(0, 80).map((e) => ({ date: fmtDateTime(e.date), by: `${e.userName}${e.role !== 'systeme' ? ` (${ROLE_META[e.role].short})` : ''}`, label: <span>{e.action}{e.before !== undefined && <span className="text-xs text-slate-500"> — {e.before} → {e.after}</span>}{e.reason && <span className="text-xs text-slate-500"> — motif : {e.reason}</span>}</span> }))} />
            </div>
          </Card>
        )}
      </div>

      {modal === 'edit' && <VehicleForm open onClose={() => setModal(undefined)} vehicle={v} />}
      {modal === 'affect' && <AffectationForm open onClose={() => setModal(undefined)} vehicle={v} />}
      {modal === 'drivers' && <DriversModal open onClose={() => setModal(undefined)} vehicle={v} />}
      {modal === 'incident' && <IncidentForm open onClose={() => setModal(undefined)} vehicle={v} />}
      {modal === 'repair' && <RepairRequestModal open onClose={() => setModal(undefined)} vehicle={v} onCreated={(x) => nav(`/reparations/${x}`)} />}
      {modal === 'plan' && <PlanMaintenanceModal open onClose={() => setModal(undefined)} vehicle={v} />}
      {modal === 'km' && <MileageModal vehicle={v} onClose={() => setModal(undefined)} onSave={(km) => act(recordMileage(v.id, km))} />}
      {modal === 'manager' && <ManagerModal vehicle={v} candidates={localCandidates} onClose={() => setModal(undefined)} onSave={(u) => act(setLocalManager(v.id, u))} />}
      {mnt && <MaintenanceDoneModal open onClose={() => setMnt(undefined)} taskId={mnt} vehicle={v} defaultCost={state.maintenance.find((m) => m.id === mnt)?.cost ?? 0} />}
      <ConfirmModal open={modal === 'qr'} onClose={() => setModal(undefined)} onConfirm={() => act(regenerateQr(v.id))} title="Régénérer le QR code" confirmLabel="Régénérer">
        Un nouveau jeton est créé ; l’ancien QR code est révoqué et ne permet plus d’ouvrir la fiche. Pensez à réimprimer l’étiquette.
      </ConfirmModal>
      <ReasonModal open={modal === 'immo'} onClose={() => setModal(undefined)} title={`Immobiliser ${v.id}`} label="Motif de l’immobilisation" danger confirmLabel="Immobiliser" onConfirm={(x) => act(declareImmobilisation(v.id, x))} />
      {modal === 'lift' && <LiftImmobilisationModal open onClose={() => setModal(undefined)} vehicle={v} />}
      <ReasonModal open={modal === 'exit'} onClose={() => setModal(undefined)} title={`Sortie du parc — ${v.id}`} intro="Réforme, cession, vol ou destruction : le véhicule n’est plus exploitable, son QR code est révoqué et son historique conservé." label="Motif et référence de la décision" danger confirmLabel="Sortir du parc" onConfirm={(x) => act(exitFleet(v.id, x))} />
    </>
  )
}

function TableOrEmpty({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty: string }) {
  if (!rows.length) return <Empty title={empty} />
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line bg-slate-50/70 text-left text-xs text-slate-500">
            {head.map((h) => (
              <th key={h} className="px-4 py-2 font-medium whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line/70 last:border-0">
              {r.map((c, k) => (
                <td key={k} className="tnum px-4 py-2.5 whitespace-nowrap text-slate-700">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function MileageModal({ vehicle, onClose, onSave }: { vehicle: Asset; onClose: () => void; onSave: (km: number) => boolean }) {
  const [km, setKm] = useState(String(vehicle.mileage))
  return (
    <Modal
      open
      onClose={onClose}
      title={`Relevé kilométrique — ${vehicle.id}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" onClick={() => onSave(Number(km)) && onClose()}>
            Enregistrer
          </Button>
        </>
      }
    >
      <Field label="Kilométrage au compteur" hint={`Dernier relevé : ${num(vehicle.mileage)} km le ${fmtDate(vehicle.mileageUpdatedAt)} — un relevé inférieur est refusé`}>
        <Input type="number" value={km} onChange={(e) => setKm(e.target.value)} />
      </Field>
    </Modal>
  )
}

function ManagerModal({ vehicle, candidates, onClose, onSave }: { vehicle: Asset; candidates: { id: string; name: string; title: string }[]; onClose: () => void; onSave: (id: string) => boolean }) {
  const [u, setU] = useState(vehicle.localManagerId ?? candidates[0]?.id ?? '')
  return (
    <Modal
      open
      onClose={onClose}
      title="Désigner le responsable local"
      subtitle="Il suit le véhicule au quotidien pour l’organisation bénéficiaire"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" disabled={!u} onClick={() => onSave(u) && onClose()}>
            Désigner
          </Button>
        </>
      }
    >
      <Select value={u} onChange={(e) => setU(e.target.value)}>
        {candidates.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} — {c.title}
          </option>
        ))}
      </Select>
    </Modal>
  )
}
