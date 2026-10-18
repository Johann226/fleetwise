import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lock, QrCode, ScanLine, Search } from 'lucide-react'
import { useStore } from '../../store/store'
import { Button, Card, CardHeader, Input, PageHeader } from '../../components/ui'
import { QrImage, RepairBadge, Simulated } from '../../components/common'
import { GARAGE_ACTIVE, visibleRepairs } from '../../lib/access'

type Outcome = { kind: 'ok'; vehicleId: string } | { kind: 'denied' } | { kind: 'revoked' } | { kind: 'unknown' }

export default function GarageLookup() {
  const { state } = useStore()
  const nav = useNavigate()
  const sess = state.session!
  const [q, setQ] = useState('')
  const [res, setRes] = useState<Outcome>()
  // Seuls les dossiers en cours ouvrent l'accès : un dossier clôturé ne donne plus droit à la fiche
  const mine = visibleRepairs(state, sess).filter((r) => GARAGE_ACTIVE.includes(r.status))
  const confided = [...new Set(mine.map((r) => r.assetId))].map((id) => state.assets.find((a) => a.id === id)!)
  // Une étiquette d'un véhicule non confié, pour montrer le refus d'accès
  const other = state.assets.find((a) => !mine.some((r) => r.assetId === a.id) && a.status !== 'sorti')

  const lookup = (raw: string) => {
    const t = raw.trim().toUpperCase().replace(/^FLEETWISE:V:/, '')
    if (!t) return
    const v = state.assets.find((a) => a.qrToken === t || a.plate.toUpperCase() === t || a.id === t || a.inventoryCode.toUpperCase() === t)
    if (!v) return setRes(state.assets.some((a) => a.revokedQrTokens.includes(t)) ? { kind: 'revoked' } : { kind: 'unknown' })
    setRes(mine.some((r) => r.assetId === v.id) ? { kind: 'ok', vehicleId: v.id } : { kind: 'denied' })
  }
  const found = res?.kind === 'ok' ? state.assets.find((a) => a.id === res.vehicleId) : undefined

  return (
    <>
      <PageHeader title="Retrouver un véhicule" description="Scannez le QR code apposé sur le véhicule, ou saisissez son jeton, son immatriculation ou son identifiant. Seuls les véhicules confiés à votre garage sont accessibles." />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Recherche" />
          <div className="space-y-3 p-4">
            <div className="flex gap-2">
              <Input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && lookup(q)} placeholder="FW-XXXXXXXXXX, DM-1234-BF, VEH-0001…" />
              <Button variant="primary" icon={Search} onClick={() => lookup(q)}>
                Rechercher
              </Button>
            </div>
            {res?.kind === 'denied' && (
              <div className="flex items-start gap-2 rounded-md bg-red-50 px-3 py-2.5 text-sm text-red-800 ring-1 ring-red-600/20 ring-inset">
                <Lock className="mt-0.5 size-4 shrink-0" /> Accès refusé : aucun dossier en cours ne confie ce véhicule à votre garage. Aucune information n’est affichée.
              </div>
            )}
            {res?.kind === 'revoked' && <div className="rounded-md bg-amber-50 px-3 py-2.5 text-sm text-amber-800 ring-1 ring-amber-600/20 ring-inset">Ce QR code a été révoqué et remplacé : demandez l’étiquette à jour au responsable du véhicule.</div>}
            {res?.kind === 'unknown' && <div className="rounded-md bg-slate-50 px-3 py-2.5 text-sm text-slate-600 ring-1 ring-line ring-inset">Aucun véhicule ne correspond.</div>}
            {found && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-3">
                <div className="text-sm font-semibold text-slate-900">
                  {found.plate} · {found.brand} {found.model}
                </div>
                <div className="text-xs text-slate-500">{found.id}</div>
                <ul className="mt-2 space-y-1">
                  {mine
                    .filter((r) => r.assetId === found.id)
                    .map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-2">
                        <button onClick={() => nav(`/reparations/${r.id}`)} className="text-sm font-medium text-brand-600 hover:underline">
                          Dossier {r.id}
                        </button>
                        <RepairBadge status={r.status} />
                      </li>
                    ))}
                </ul>
                <Button size="sm" className="mt-2" onClick={() => nav(`/parc/${found.id}`)}>
                  Ouvrir la fiche (informations autorisées)
                </Button>
              </div>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Simulation de scan" subtitle="Cliquez sur une étiquette pour simuler le scan par la caméra" />
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
            {[...confided, ...(other ? [other] : [])].map((v) => (
              <button
                key={v.id}
                onClick={() => {
                  setQ(v.qrToken)
                  lookup(v.qrToken)
                }}
                className="flex flex-col items-center gap-1.5 rounded-md border border-line p-2 hover:border-brand-500/50 hover:bg-slate-50"
              >
                <QrImage token={v.qrToken} size={96} />
                <span className="flex items-center gap-1 text-[11px] text-slate-600">
                  <ScanLine className="size-3" /> {v === other ? 'Véhicule non confié' : v.plate}
                </span>
              </button>
            ))}
            {!confided.length && (
              <p className="col-span-full flex items-center gap-2 text-sm text-slate-500">
                <QrCode className="size-4" /> Aucun véhicule confié en ce moment.
              </p>
            )}
          </div>
          <div className="px-4 pb-4">
            <Simulated>la caméra n’est pas utilisée. En production, le QR ne porterait qu’un identifiant opaque, révocable, et n’ouvrirait rien sans authentification.</Simulated>
          </div>
        </Card>
      </div>
    </>
  )
}
