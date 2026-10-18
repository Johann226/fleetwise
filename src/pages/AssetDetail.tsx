import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Gauge, Pencil, Printer, Receipt, UserPlus, Wrench } from 'lucide-react'
import type { ReactNode } from 'react'
import { useStore } from '../store/store'
import { PHOTO_CREDITS, photoKey } from '../lib/photos'
import { AssetThumb, Badge, Button, Card, CardHeader, DL, Empty, Tabs } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { AssetStatusBadge, RepairBadge, Stat } from '../components/common'
import { AssetForm, AssignForm, ExpenseForm, MeterForm, RepairForm } from '../components/forms'
import { SANDBOX, fcfa, fmtDate, num, num1 } from '../lib/format'
import { DOC_LABEL, MODE_LABEL, DOC_TONE, VALIDATION_LABEL, VALIDATION_TONE, docStatus, isMaintenanceCat, isOverdue, meterOf, meterUnit, sum, ytd } from '../lib/selectors'

type Tab = 'depenses' | 'reparations' | 'carburant' | 'maintenance' | 'affectations' | 'missions' | 'incidents' | 'documents'
type ModalKind = 'edit' | 'meter' | 'panne' | 'ordre' | 'expense' | 'assign' | null

const MISSION_LABEL = { demande: 'Demande', approuvee: 'Approuvée', refusee: 'Refusée', en_cours: 'En cours', terminee: 'Terminée', cloturee: 'Clôturée' }
const SEVERITY = { mineure: ['Mineure', 'gray'], moderee: ['Modérée', 'orange'], grave: ['Grave', 'red'] } as const

function PhotoCaption({ photo, category }: { photo?: string; category: string }) {
  const key = photoKey({ photo, category })
  const c = key ? PHOTO_CREDITS[key] : undefined
  if (!c) return <p className="mt-1 text-center text-[11px] text-slate-400">Illustration générique</p>
  return (
    <p className="mt-1 text-center text-[10.5px] leading-tight text-slate-400">
      Photo d’illustration (modèle équivalent) · {c.author}, {c.license}
    </p>
  )
}

export default function AssetDetail() {
  const { id } = useParams()
  return <AssetView key={id} id={id ?? ''} />
}

function AssetView({ id }: { id: string }) {
  const { state } = useStore()
  const a = state.assets.find((x) => x.id === id)
  const [tab, setTab] = useState<Tab>('depenses')
  const [modal, setModal] = useState<ModalKind>(null)

  const data = useMemo(() => {
    if (!a) return null
    const expenses = state.expenses.filter((e) => e.assetId === a.id).sort((x, y) => y.date.localeCompare(x.date))
    const y = ytd(state).filter((e) => e.assetId === a.id)
    const fuel = expenses.filter((e) => e.category === 'Carburant')
    const fuelY = y.filter((e) => e.category === 'Carburant')
    const meters = y.map((e) => e.meter).filter((m): m is number => m !== undefined)
    const usage = meters.length > 1 ? Math.max(...meters) - Math.min(...meters) : 0
    // Litres consommés entre le premier et le dernier plein : le dernier plein n'est pas encore consommé
    const fuelMeters = [...fuelY].filter((e) => e.meter !== undefined).sort((x, z) => x.date.localeCompare(z.date))
    const fuelUsage = fuelMeters.length > 1 ? (fuelMeters[fuelMeters.length - 1].meter ?? 0) - (fuelMeters[0].meter ?? 0) : 0
    const consumed = fuelMeters.slice(0, -1).reduce((t, e) => t + (e.quantity ?? 0), 0)
    return {
      expenses,
      fuel,
      total: sum(y),
      fuelY: sum(fuelY),
      maintY: sum(y.filter((e) => isMaintenanceCat(e.category))),
      usage,
      rate: fuelUsage > 0 ? (consumed / fuelUsage) * (a.kind === 'vehicule' ? 100 : 1) : 0,
      repairs: state.repairs.filter((r) => r.assetId === a.id).sort((x, z) => z.date.localeCompare(x.date)),
      assignments: state.assignments.filter((x) => x.assetId === a.id).sort((x, z) => z.start.localeCompare(x.start)),
      missions: state.missions.filter((m) => m.assetId === a.id).sort((x, z) => z.start.localeCompare(x.start)),
      incidents: state.incidents.filter((i) => i.assetId === a.id),
      maintenance: state.maintenance.filter((m) => m.assetId === a.id).sort((x, z) => z.dueDate.localeCompare(x.dueDate)),
      documents: state.documents.filter((d) => d.assetId === a.id),
    }
  }, [a, state])

  if (!a || !data) {
    return (
      <div className="py-10 text-center">
        <Empty title="Actif introuvable" text={`Aucun véhicule ni équipement ne porte l’identifiant ${id} dans ce jeu de données.`} />
        <Link to="/parc" className="text-sm font-medium text-brand-600 hover:underline">
          Retour au parc
        </Link>
      </div>
    )
  }

  const isVeh = a.kind === 'vehicule'
  const isGenset = a.category === 'Groupe électrogène'
  const unit = meterUnit(a)
  const driver = state.drivers.find((d) => d.id === a.responsibleId)
  const nextMeter = isVeh ? a.nextServiceKm : a.nextServiceHours
  const overdue = isOverdue(a)
  const openRepair = data.repairs.find((r) => !['cloture', 'refuse', 'brouillon', 'termine'].includes(r.status))
  const perUnit = data.usage > 0 ? data.total / data.usage : 0
  const consumption = data.rate
  const backTo = isVeh ? '/parc' : '/equipements'

  const identity: [string, ReactNode][] = isVeh
    ? [
        ['Immatriculation', <span className="font-mono">{a.plate}</span>],
        ['Marque et modèle', `${a.brand} ${a.model}`],
        ['Catégorie', a.category],
        ['Année', a.year],
        ['Carburant', a.fuel],
        ['Kilométrage', `${num(a.mileage ?? 0)} km`],
        ['Site', a.site],
        ['Service', a.service],
        ['Conducteur / responsable', driver ? <Link to={`/conducteurs?id=${driver.id}`} className="text-brand-600 hover:underline">{driver.name}</Link> : '—'],
        ['Valeur d’acquisition', fcfa(a.acquisitionValue)],
      ]
    : isGenset
      ? [
          ['Marque et modèle', `${a.brand} ${a.model}`],
          ['Puissance', `${a.kva ?? '—'} kVA`],
          ['Carburant', a.fuel],
          ['Heures moteur', `${num(a.hours ?? 0)} h`],
          ['Site d’installation', a.site],
          ['Service', a.service],
          ['Responsable', driver?.name ?? '—'],
          ['Année', a.year],
          ['Consommation moyenne', consumption ? `${num1(consumption)} L/h` : '—'],
          ['Valeur d’acquisition', fcfa(a.acquisitionValue)],
        ]
      : [
          ['Marque et modèle', `${a.brand} ${a.model}`],
          ['Type d’engin', a.category],
          ['Heures moteur', `${num(a.hours ?? 0)} h`],
          ['Chantier', a.site],
          ['Service', a.service],
          ['Opérateur / responsable', driver?.name ?? '—'],
          ['Année', a.year],
          ['Carburant', a.fuel],
          ['Coût d’exploitation', perUnit ? `${fcfa(perUnit)} / h` : '—'],
          ['Valeur d’acquisition', fcfa(a.acquisitionValue)],
        ]

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'depenses', label: 'Dépenses', count: data.expenses.length },
    { id: 'reparations', label: 'Réparations', count: data.repairs.length },
    { id: 'carburant', label: 'Carburant', count: data.fuel.length },
    { id: 'maintenance', label: 'Maintenance', count: data.maintenance.length },
    { id: 'affectations', label: 'Affectations', count: data.assignments.length },
    ...(isVeh ? [{ id: 'missions' as Tab, label: 'Missions', count: data.missions.length }] : []),
    { id: 'incidents', label: 'Incidents', count: data.incidents.length },
    { id: 'documents', label: 'Documents', count: data.documents.length },
  ]

  return (
    <>
      <Link to={backTo} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 print:hidden">
        <ArrowLeft className="size-4" /> {isVeh ? 'Parc automobile' : 'Équipements'}
      </Link>

      <Card className="mb-4">
        <div className="flex flex-col gap-4 p-4 md:flex-row">
          <div className="md:w-72">
            <AssetThumb hue={a.hue} kind={a.kind} category={a.category} photo={a.photo} size="lg" />
            <PhotoCaption photo={a.photo} category={a.category} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-slate-900">{a.id}</h1>
              <AssetStatusBadge status={a.status} />
              {overdue && <Badge tone="red">Maintenance en retard</Badge>}
              {openRepair && (
                <Link to={`/reparations/${openRepair.id}`}>
                  <Badge tone="orange">Ordre {openRepair.id} en cours</Badge>
                </Link>
              )}
            </div>
            <p className="mt-0.5 text-sm text-slate-600">
              {a.brand} {a.model} · {a.category}
              {a.plate && ` · ${a.plate}`}
              {a.kva && ` · ${a.kva} kVA`} · depuis le {fmtDate(a.statusSince)} ({a.status === 'disponible' ? 'disponible' : 'statut actuel'})
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Coût cumulé (année)" value={fcfa(data.total)} />
              <Stat label="Carburant (année)" value={fcfa(data.fuelY)} />
              <Stat label="Maintenance (année)" value={fcfa(data.maintY)} />
              <Stat label={`Coût par ${unit === 'km' ? 'km' : 'heure'}`} value={perUnit ? fcfa(perUnit) : '—'} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2 print:hidden">
              <Button size="sm" icon={Pencil} onClick={() => setModal('edit')}>
                Modifier
              </Button>
              <Button size="sm" icon={Gauge} onClick={() => setModal('meter')}>
                {isVeh ? 'Relevé kilométrique' : 'Relevé d’heures'}
              </Button>
              <Button size="sm" icon={AlertTriangle} variant="danger" onClick={() => setModal('panne')}>
                Déclarer une panne
              </Button>
              <Button size="sm" icon={Wrench} variant="primary" onClick={() => setModal('ordre')}>
                Créer un ordre de réparation
              </Button>
              <Button size="sm" icon={Receipt} onClick={() => setModal('expense')}>
                Ajouter une dépense
              </Button>
              <Button size="sm" icon={UserPlus} onClick={() => setModal('assign')}>
                Affecter
              </Button>
              {!SANDBOX && <Button size="sm" icon={Printer} variant="ghost" onClick={() => window.print()} title="Ouvre la boîte d’impression du navigateur (enregistrement en PDF possible)">
                Imprimer / PDF
              </Button>}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title={isVeh ? 'Identité du véhicule' : isGenset ? 'Fiche groupe électrogène' : 'Fiche engin'} subtitle={isVeh ? undefined : 'Structure commune à tous les actifs, champs adaptés au type'} />
          <div className="p-4">
            <DL cols={3} items={identity} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Maintenance" subtitle={overdue ? 'Échéance dépassée' : 'Prochaine échéance planifiée'} />
          <div className="space-y-3 p-4 text-sm">
            <DL
              items={[
                ['Dernière maintenance', fmtDate(a.lastServiceDate)],
                ['Prochaine (date)', <span className={overdue ? 'text-red-600' : ''}>{fmtDate(a.nextServiceDate)}</span>],
                ['Prochaine (compteur)', nextMeter ? `${num(nextMeter)} ${unit}` : '—'],
                ['Reste avant échéance', nextMeter ? <span className={nextMeter - meterOf(a) <= 0 ? 'text-red-600' : ''}>{num(nextMeter - meterOf(a))} {unit}</span> : '—'],
                [isVeh ? 'Distance (année)' : 'Heures (année)', data.usage ? `${num(data.usage)} ${unit}` : '—'],
                ['Consommation', consumption ? (isVeh ? `${num1(consumption)} L/100 km` : `${num1(consumption)} L/h`) : '—'],
              ]}
            />
            <Link to="/maintenance" className="inline-block text-xs font-medium text-brand-600 hover:underline print:hidden">
              Voir le plan de maintenance
            </Link>
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <div className="px-4 pt-2" id="historique">
          <Tabs tabs={tabs} value={tab} onChange={setTab} />
        </div>
        {tab === 'depenses' && (
          <DataTable
            rows={data.expenses}
            rowKey={(e) => e.id}
            pageSize={10}
            columns={[
              { key: 'date', header: 'Date', sort: (e) => e.date, render: (e) => fmtDate(e.date) },
              { key: 'id', header: 'Référence', render: (e) => e.id },
              { key: 'cat', header: 'Catégorie', sort: (e) => e.category, render: (e) => e.category },
              { key: 'sup', header: 'Fournisseur', hideOnMobile: true, className: 'max-w-48 truncate', render: (e) => e.supplier },
              { key: 'desc', header: 'Description', hideOnMobile: true, className: 'max-w-56 truncate', render: (e) => (e.repairId ? <Link className="text-brand-600 hover:underline" to={`/reparations/${e.repairId}`}>{e.description}</Link> : e.description) },
              { key: 'amount', header: 'Montant', align: 'right', sort: (e) => e.amount, render: (e) => <span className="font-medium">{fcfa(e.amount)}</span> },
              { key: 'st', header: 'Validation', render: (e) => <Badge tone={VALIDATION_TONE[e.status]}>{VALIDATION_LABEL[e.status]}</Badge> },
            ]}
            initialSort={{ key: 'date', dir: 'desc' }}
            emptyText="Aucune dépense enregistrée pour cet actif."
          />
        )}
        {tab === 'reparations' && (
          <DataTable
            rows={data.repairs}
            rowKey={(r) => r.id}
            pageSize={10}
            columns={[
              { key: 'id', header: 'N° ordre', render: (r) => <Link className="font-medium text-brand-600 hover:underline" to={`/reparations/${r.id}`}>{r.id}</Link> },
              { key: 'date', header: 'Date', render: (r) => fmtDate(r.date) },
              { key: 'desc', header: 'Description', className: 'whitespace-normal min-w-56', render: (r) => r.description },
              { key: 'garage', header: 'Garage', hideOnMobile: true, render: (r) => state.garages.find((g) => g.id === r.garageId)?.name ?? '—' },
              { key: 'st', header: 'Statut', render: (r) => <RepairBadge status={r.status} /> },
              { key: 'amount', header: 'Montant', align: 'right', render: (r) => fcfa(r.invoiced ?? r.approved ?? r.quote ?? r.estimate) },
            ]}
            emptyText="Aucun ordre de réparation pour cet actif."
          />
        )}
        {tab === 'carburant' && (
          <DataTable
            rows={data.fuel}
            rowKey={(e) => e.id}
            pageSize={10}
            columns={[
              { key: 'date', header: 'Date', sort: (e) => e.date, render: (e) => fmtDate(e.date) },
              { key: 'sup', header: 'Station', render: (e) => e.supplier },
              { key: 'l', header: 'Litres', align: 'right', render: (e) => num(e.quantity ?? 0) },
              { key: 'p', header: 'Prix / L', align: 'right', render: (e) => fcfa(e.unitPrice ?? 0) },
              { key: 'm', header: isVeh ? 'Kilométrage' : 'Heures', align: 'right', render: (e) => (e.meter !== undefined ? `${num(e.meter)} ${unit}` : '—') },
              { key: 'amount', header: 'Total', align: 'right', sort: (e) => e.amount, render: (e) => <span className="font-medium">{fcfa(e.amount)}</span> },
            ]}
            initialSort={{ key: 'date', dir: 'desc' }}
            emptyText="Aucun plein enregistré."
          />
        )}
        {tab === 'maintenance' && (
          <DataTable
            rows={data.maintenance}
            rowKey={(m) => m.id}
            pageSize={10}
            columns={[
              { key: 'type', header: 'Opération', render: (m) => m.type },
              { key: 'due', header: 'Date prévue', render: (m) => fmtDate(m.dueDate) },
              { key: 'meter', header: 'Échéance compteur', align: 'right', render: (m) => (m.dueMeter ? `${num(m.dueMeter)} ${unit}` : '—') },
              { key: 'resp', header: 'Responsable', hideOnMobile: true, render: (m) => m.responsible },
              { key: 'st', header: 'Statut', render: (m) => <Badge tone={m.status === 'realise' ? 'green' : m.status === 'en_cours' ? 'indigo' : 'blue'}>{m.status === 'realise' ? `Réalisé le ${fmtDate(m.doneDate)}` : m.status === 'en_cours' ? 'En cours' : 'Planifié'}</Badge> },
              { key: 'cost', header: 'Coût', align: 'right', render: (m) => fcfa(m.cost) },
            ]}
            emptyText="Aucune opération de maintenance."
          />
        )}
        {tab === 'affectations' && (
          <DataTable
            rows={data.assignments}
            rowKey={(x) => x.id}
            pageSize={10}
            columns={[
              { key: 'start', header: 'Début', render: (x) => fmtDate(x.start) },
              { key: 'end', header: 'Fin', render: (x) => (x.end ? fmtDate(x.end) : <Badge tone="green">En cours</Badge>) },
              { key: 'mode', header: 'Mode', render: (x) => MODE_LABEL[x.mode] },
              { key: 'who', header: 'Conducteur', render: (x) => state.drivers.find((d) => d.id === x.driverId)?.name ?? '—' },
              { key: 'site', header: 'Site / service', hideOnMobile: true, render: (x) => `${x.site} · ${x.service}` },
              { key: 'reason', header: 'Motif', hideOnMobile: true, render: (x) => x.reason },
            ]}
            emptyText="Aucune affectation."
          />
        )}
        {tab === 'missions' && (
          <DataTable
            rows={data.missions}
            rowKey={(m) => m.id}
            pageSize={10}
            columns={[
              { key: 'id', header: 'Mission', render: (m) => <Link className="font-medium text-brand-600 hover:underline" to="/missions">{m.id}</Link> },
              { key: 'dest', header: 'Destination', render: (m) => m.destination },
              { key: 'start', header: 'Départ', render: (m) => fmtDate(m.start) },
              { key: 'end', header: 'Retour prévu', render: (m) => fmtDate(m.end) },
              { key: 'km', header: 'Distance', align: 'right', render: (m) => (m.kmEnd && m.kmStart ? `${num(m.kmEnd - m.kmStart)} km` : '—') },
              { key: 'st', header: 'Statut', render: (m) => <Badge tone={m.status === 'en_cours' ? 'indigo' : m.status === 'refusee' ? 'red' : m.status === 'demande' ? 'orange' : 'green'}>{MISSION_LABEL[m.status]}</Badge> },
            ]}
            emptyText="Aucune mission."
          />
        )}
        {tab === 'incidents' && (
          <DataTable
            rows={data.incidents}
            rowKey={(i) => i.id}
            columns={[
              { key: 'id', header: 'Référence', render: (i) => <Link className="font-medium text-brand-600 hover:underline" to={`/incidents?id=${i.id}`}>{i.id}</Link> },
              { key: 'date', header: 'Date', render: (i) => fmtDate(i.date) },
              { key: 'type', header: 'Type', render: (i) => i.type },
              { key: 'desc', header: 'Description', className: 'whitespace-normal min-w-56', render: (i) => i.description },
              { key: 'sev', header: 'Gravité', render: (i) => <Badge tone={SEVERITY[i.severity][1]}>{SEVERITY[i.severity][0]}</Badge> },
              { key: 'cost', header: 'Coût estimé', align: 'right', render: (i) => fcfa(i.cost) },
            ]}
            emptyText="Aucun incident déclaré pour cet actif."
          />
        )}
        {tab === 'documents' && (
          <DataTable
            rows={data.documents}
            rowKey={(d) => d.id}
            columns={[
              { key: 'type', header: 'Document', render: (d) => d.type },
              { key: 'issued', header: 'Émission', render: (d) => fmtDate(d.issued) },
              { key: 'exp', header: 'Expiration', render: (d) => fmtDate(d.expires) },
              { key: 'st', header: 'Statut', render: (d) => <Badge tone={DOC_TONE[docStatus(d)]}>{DOC_LABEL[docStatus(d)]}</Badge> },
              { key: 'act', header: '', align: 'right', render: () => <Link className="text-xs font-medium text-brand-600 hover:underline" to={`/documents?actif=${a.id}`}>Gérer</Link> },
            ]}
            emptyText="Aucun document."
          />
        )}
      </Card>

      {modal === 'edit' && <AssetForm open onClose={() => setModal(null)} kind={a.kind} asset={a} />}
      {modal === 'meter' && <MeterForm open onClose={() => setModal(null)} assetId={a.id} />}
      {(modal === 'panne' || modal === 'ordre') && <RepairForm open onClose={() => setModal(null)} assetId={a.id} mode={modal} />}
      {modal === 'expense' && <ExpenseForm open onClose={() => setModal(null)} assetId={a.id} />}
      {modal === 'assign' && <AssignForm open onClose={() => setModal(null)} assetId={a.id} />}
    </>
  )
}

