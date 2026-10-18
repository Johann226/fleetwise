import { useState } from 'react'
import { PencilLine } from 'lucide-react'
import type { Trip } from '../../data/types'
import { useStore } from '../../store/store'
import { useToast } from '../../components/toast'
import { Badge, Button, Card, Empty, Field, Input, Modal, Textarea } from '../../components/ui'
import { fmtDateTime, num } from '../../lib/format'

export default function DriverTrips() {
  const { state } = useStore()
  const sess = state.session!
  const [edit, setEdit] = useState<Trip>()
  const list = state.trips.filter((t) => t.driverId === sess.userId).sort((a, b) => b.start.localeCompare(a.start))
  const incidents = state.incidents.filter((i) => i.declaredBy === sess.userId)
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-slate-900">Mes déplacements</h1>
      <Card>
        {list.length ? (
          <ul className="divide-y divide-line">
            {list.map((t) => (
              <li key={t.id} className="space-y-1 px-3 py-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-slate-800">{t.destination}</span>
                    <span className="block truncate text-xs text-slate-500">{t.reason}</span>
                  </span>
                  {t.status === 'en_cours' ? <Badge tone="indigo">En cours</Badge> : <span className="tnum shrink-0 font-medium">{num((t.kmEnd ?? t.kmStart) - t.kmStart)} km</span>}
                </div>
                <div className="tnum text-xs text-slate-500">
                  {t.vehicleId} · {fmtDateTime(t.start)} · {num(t.kmStart)} → {t.kmEnd !== undefined ? `${num(t.kmEnd)} km` : '…'} · {t.passengers} passager(s)
                </div>
                {t.status === 'terminee' && (
                  <button onClick={() => setEdit(t)} className="inline-flex items-center gap-1 text-xs font-medium text-brand-600">
                    <PencilLine className="size-3" /> Corriger le kilométrage
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Aucun déplacement" text="Vos déplacements apparaîtront ici." />
        )}
      </Card>
      {incidents.length > 0 && (
        <div>
          <div className="mb-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">Mes déclarations</div>
          <Card>
            <ul className="divide-y divide-line">
              {incidents.map((i) => (
                <li key={i.id} className="px-3 py-2.5 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="font-medium text-slate-800">
                      {i.type} · {i.assetId}
                    </span>
                    <Badge tone={i.status === 'clos' ? 'gray' : 'orange'}>{i.status === 'clos' ? 'Clos' : i.status === 'ouvert' ? 'Transmis' : 'En traitement'}</Badge>
                  </div>
                  <div className="truncate text-xs text-slate-500">{i.description}</div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
      {edit && <CorrectModal trip={edit} onClose={() => setEdit(undefined)} />}
    </div>
  )
}

function CorrectModal({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const { correctTrip } = useStore()
  const toast = useToast()
  const [km, setKm] = useState(String(trip.kmEnd ?? trip.kmStart))
  const [reason, setReason] = useState('')
  return (
    <Modal
      open
      onClose={onClose}
      title="Corriger le kilométrage de retour"
      subtitle="La correction est motivée et tracée dans le journal ; l’ancienne valeur est conservée."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const r = correctTrip(trip.id, Number(km), reason)
              toast.result(r)
              if (r.ok) onClose()
            }}
          >
            Enregistrer la correction
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Kilométrage de retour" hint={`Départ : ${num(trip.kmStart)} km`}>
          <Input type="number" value={km} onChange={(e) => setKm(e.target.value)} />
        </Field>
        <Field label="Motif de la correction *">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
