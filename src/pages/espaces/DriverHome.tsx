import { useState } from 'react'
import { Link } from 'react-router-dom'
import { clsx } from 'clsx'
import { AlertOctagon, CheckCircle2, ChevronRight, ClipboardCheck, Flag, Info, Play, ShieldAlert } from 'lucide-react'
import type { Asset } from '../../data/types'
import { useStore } from '../../store/store'
import type { InspectionInput } from '../../store/store'
import { useToast } from '../../components/toast'
import { AssetThumb, Button, Card, Field, Input, Textarea } from '../../components/ui'
import { AssetStatusBadge, MaintBadge } from '../../components/common'
import { IncidentForm, InspectionFields, emptyInspection, inspectionComplete } from '../../components/forms'
import { departureBlockers } from '../../lib/workflow'
import { fmtDate, fmtDateTime, num } from '../../lib/format'
import { orgName, vehicleMaint } from '../../lib/selectors'

const VALID_MS = 12 * 3_600_000

export default function DriverHome() {
  const { state, me, inspectBeforeDeparture, startTrip, endTrip } = useStore()
  const toast = useToast()
  const sess = state.session!
  // Véhicules prêts au départ en tête : le chauffeur voit d'abord celui qu'il peut prendre
  const mine = state.assets.filter((v) => v.authorizedDriverIds.includes(sess.userId) && v.status !== 'sorti').sort((a, b) => departureBlockers(state, a, sess.userId).length - departureBlockers(state, b, sess.userId).length)
  const current = state.trips.find((t) => t.driverId === sess.userId && t.status === 'en_cours')
  const [selId, setSelId] = useState<string>()
  const v = state.assets.find((a) => a.id === (current?.vehicleId ?? selId ?? (mine.length === 1 ? mine[0].id : undefined)))
  const [incident, setIncident] = useState(false)

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Bonjour {me?.name.split(' ')[0]}</h1>
        <p className="text-sm text-slate-500">{orgName(state, sess.orgId)} · chauffeur</p>
      </div>

      {current && v ? (
        <CurrentTrip key={current.id} tripId={current.id} vehicle={v} onEnd={(km, obs) => { const r = endTrip(current.id, km, obs); toast.result(r); return r.ok }} onIncident={() => setIncident(true)} />
      ) : (
        <>
          {mine.length === 0 && (
            <Card className="p-4 text-sm text-slate-600">
              Aucun véhicule ne vous est attribué. Le responsable de votre organisation doit vous désigner comme chauffeur autorisé sur un véhicule.
            </Card>
          )}
          {mine.length > 1 && (
            <div>
              <div className="mb-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">Mes véhicules autorisés</div>
              <div className="space-y-2">
                {mine.map((x) => (
                  <button key={x.id} onClick={() => setSelId(x.id)} className={clsx('flex w-full items-center gap-3 rounded-lg border bg-white p-2.5 text-left', v?.id === x.id ? 'border-ink-900 ring-1 ring-ink-900' : 'border-line')}>
                    <AssetThumb hue={x.hue} category={x.category} photo={x.photo} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-slate-800">
                        {x.plate} · {x.id}
                      </span>
                      <span className="block truncate text-xs text-slate-500">
                        {x.brand} {x.model}
                      </span>
                    </span>
                    {departureBlockers(state, x, sess.userId).length ? <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 ring-1 ring-red-600/20 ring-inset">Départ bloqué</span> : <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-600/20 ring-inset">Prêt</span>}
                  </button>
                ))}
              </div>
            </div>
          )}
          {v && <VehiclePanel key={v.id} vehicle={v} onInspect={(i) => { const r = inspectBeforeDeparture(v.id, i); toast.result(r); return r }} onStart={(f) => { const r = startTrip({ vehicleId: v.id, ...f }); toast.result(r); return r.ok }} onIncident={() => setIncident(true)} />}
        </>
      )}

      <RecentTrips />
      <p className="flex items-start gap-1.5 text-[11px] text-slate-400">
        <Info className="mt-0.5 size-3 shrink-0" /> L’espace chauffeur ne donne accès ni aux affectations, ni aux données financières, ni aux autres organisations.
      </p>
      {incident && v && <IncidentForm open onClose={() => setIncident(false)} vehicle={v} tripId={current?.id} />}
    </div>
  )
}

function VehicleInfo({ v }: { v: Asset }) {
  const { state } = useStore()
  const last = [...state.inspections].reverse().find((i) => i.vehicleId === v.id && i.kind === 'depart')
  return (
    <Card>
      <div className="flex gap-3 p-3">
        <div className="w-32 shrink-0">
          <AssetThumb hue={v.hue} category={v.category} photo={v.photo} size="lg" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-base font-semibold text-slate-900">{v.plate}</div>
          <div className="truncate text-xs text-slate-500">
            {v.id} · {v.brand} {v.model}
          </div>
          <div className="flex flex-wrap gap-1">
            <AssetStatusBadge status={v.status} />
            <MaintBadge status={vehicleMaint(v)} />
          </div>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-px border-t border-line bg-line text-sm">
        {[
          ['Kilométrage', `${num(v.mileage)} km`],
          ['Relevé du', fmtDate(v.mileageUpdatedAt)],
          ['Dernière inspection', last ? `${fmtDate(last.date)} · ${last.critical ? 'critique' : Object.values(last.items).some((x) => x !== 'ok') ? 'anomalies' : 'conforme'}` : 'Aucune'],
          ['Prochain entretien', v.nextServiceDate || v.nextServiceKm ? `${fmtDate(v.nextServiceDate)}${v.nextServiceKm ? ` · ${num(v.nextServiceKm)} km` : ''}` : 'Non planifié'],
        ].map(([k, x]) => (
          <div key={k} className="bg-white px-3 py-2">
            <dt className="text-[11px] text-slate-500">{k}</dt>
            <dd className="tnum font-medium text-slate-800">{x}</dd>
          </div>
        ))}
      </dl>
      <Link to={`/parc/${v.id}`} className="flex items-center justify-between border-t border-line px-3 py-2.5 text-sm text-brand-600">
        Informations du véhicule <ChevronRight className="size-4" />
      </Link>
    </Card>
  )
}

function VehiclePanel({ vehicle: v, onInspect, onStart, onIncident }: { vehicle: Asset; onInspect: (i: InspectionInput) => { ok: boolean; critical?: boolean }; onStart: (f: { kmStart: number; destination: string; reason: string; passengers: number }) => boolean; onIncident: () => void }) {
  const { state } = useStore()
  const sess = state.session!
  const lastMine = [...state.inspections].reverse().find((i) => i.vehicleId === v.id && i.userId === sess.userId && i.kind === 'depart')
  const validIns = lastMine && !lastMine.critical && Date.now() - new Date(lastMine.date).getTime() < VALID_MS ? lastMine : undefined
  const [ins, setIns] = useState<InspectionInput>(() => emptyInspection(v.mileage))
  const [inspecting, setInspecting] = useState(false)
  const [f, setF] = useState({ km: String(v.mileage), destination: '', reason: '', passengers: '0' })
  const reasons = departureBlockers(state, v, sess.userId)
  const blocked = reasons.length > 0
  return (
    <div className="space-y-3">
      <VehicleInfo v={v} />
      {blocked && (
        <div role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-3 text-sm text-red-800 ring-1 ring-red-600/25 ring-inset">
          <AlertOctagon className="mt-0.5 size-5 shrink-0" />
          <div>
            <div className="font-semibold">Départ impossible</div>
            <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
              {reasons.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            <div className="mt-1 text-xs">Contactez votre responsable. Vous pouvez toujours déclarer une panne ou un incident.</div>
          </div>
        </div>
      )}
      {!blocked && !validIns && (
        <Card className="p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ClipboardCheck className="size-4" /> 1. Inspection avant départ
          </div>
          {lastMine?.critical && <p className="mb-2 text-xs text-red-600">Dernière inspection : défaut critique le {fmtDateTime(lastMine.date)}.</p>}
          {inspecting ? (
            <div className="space-y-3">
              <InspectionFields value={ins} onChange={setIns} minKm={v.mileage} withFuel />
              <Button
                variant="primary"
                className="h-11 w-full"
                disabled={!inspectionComplete(ins)}
                onClick={() => {
                  const r = onInspect(ins)
                  if (r.ok) setInspecting(false)
                }}
              >
                Valider l’inspection
              </Button>
            </div>
          ) : (
            <Button variant="primary" className="h-11 w-full" icon={ClipboardCheck} onClick={() => setInspecting(true)}>
              Commencer l’inspection
            </Button>
          )}
        </Card>
      )}
      {!blocked && validIns && (
        <Card className="p-4">
          <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Play className="size-4" /> 2. Démarrer un déplacement
          </div>
          <p className="mb-3 flex items-center gap-1 text-xs text-emerald-700">
            <CheckCircle2 className="size-3.5" /> Inspection du {fmtDateTime(validIns.date)} valide 12 heures
          </p>
          <div className="space-y-3">
            <Field label="Kilométrage au départ" hint={`Au moins ${num(v.mileage)} km`}>
              <Input type="number" inputMode="numeric" value={f.km} onChange={(e) => setF({ ...f, km: e.target.value })} />
            </Field>
            <Field label="Destination *">
              <Input value={f.destination} onChange={(e) => setF({ ...f, destination: e.target.value })} placeholder="Ex. Kongoussi" />
            </Field>
            <Field label="Motif *">
              <Input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="Ex. supervision des examens" />
            </Field>
            <Field label="Nombre de passagers" hint="Le nombre seulement, sans nom">
              <Input type="number" inputMode="numeric" min={0} value={f.passengers} onChange={(e) => setF({ ...f, passengers: e.target.value })} />
            </Field>
            <Button variant="success" className="h-11 w-full" icon={Play} onClick={() => onStart({ kmStart: Number(f.km), destination: f.destination, reason: f.reason, passengers: Number(f.passengers) || 0 })}>
              Démarrer le déplacement
            </Button>
          </div>
        </Card>
      )}
      <Button variant="danger" className="h-11 w-full" icon={ShieldAlert} onClick={onIncident}>
        Déclarer une panne ou un incident
      </Button>
    </div>
  )
}

function CurrentTrip({ tripId, vehicle: v, onEnd, onIncident }: { tripId: string; vehicle: Asset; onEnd: (km: number, obs: string) => boolean; onIncident: () => void }) {
  const { state } = useStore()
  const t = state.trips.find((x) => x.id === tripId)!
  const [km, setKm] = useState('')
  const [obs, setObs] = useState('')
  const n = Number(km)
  return (
    <div className="space-y-3">
      <Card className="overflow-hidden">
        <div className="bg-indigo-600 px-4 py-3 text-white">
          <div className="text-xs opacity-80">Déplacement en cours · {t.id}</div>
          <div className="text-base font-semibold">{t.destination}</div>
          <div className="text-xs opacity-80">
            {v.plate} · départ {fmtDateTime(t.start)} · {num(t.kmStart)} km · {t.passengers} passager(s)
          </div>
        </div>
        <div className="space-y-3 p-4">
          <Field label="Kilométrage au retour *" hint={`Doit être supérieur ou égal à ${num(t.kmStart)} km`}>
            <Input type="number" inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value)} className={km && n < t.kmStart ? 'border-red-400' : ''} />
          </Field>
          {km && n >= t.kmStart && <p className="text-xs text-slate-500">Distance parcourue : {num(n - t.kmStart)} km</p>}
          {km && n < t.kmStart && <p className="text-xs text-red-600">Kilométrage incohérent : inférieur au départ.</p>}
          <Field label="Observations">
            <Textarea value={obs} onChange={(e) => setObs(e.target.value)} />
          </Field>
          <Button variant="primary" className="h-11 w-full" icon={Flag} onClick={() => onEnd(n, obs)}>
            Terminer le déplacement
          </Button>
        </div>
      </Card>
      <Button variant="danger" className="h-11 w-full" icon={ShieldAlert} onClick={onIncident}>
        Déclarer une panne ou un incident
      </Button>
    </div>
  )
}

function RecentTrips() {
  const { state } = useStore()
  const sess = state.session!
  const list = state.trips.filter((t) => t.driverId === sess.userId && t.status === 'terminee').sort((a, b) => b.start.localeCompare(a.start)).slice(0, 3)
  if (!list.length) return null
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Derniers déplacements</span>
        <Link to="/chauffeur/deplacements" className="text-xs font-medium text-brand-600">
          Tout voir
        </Link>
      </div>
      <Card>
        <ul className="divide-y divide-line">
          {list.map((t) => (
            <li key={t.id} className="px-3 py-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <span className="truncate font-medium text-slate-800">{t.destination}</span>
                <span className="tnum shrink-0 text-slate-600">{num((t.kmEnd ?? t.kmStart) - t.kmStart)} km</span>
              </div>
              <div className="text-xs text-slate-500">
                {fmtDate(t.start)} · {t.vehicleId}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
