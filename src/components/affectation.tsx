import { useState } from 'react'
import { Check, ClipboardCheck, CornerDownLeft, Undo2, X } from 'lucide-react'
import type { Affectation } from '../data/types'
import { useStore } from '../store/store'
import type { Result } from '../store/store'
import { useToast } from './toast'
import { Button, Field, Select } from './ui'
import { fcfa, fmtDate, num } from '../lib/format'
import { ReasonModal } from './common'
import { InspectionModal } from './forms'

/** Boutons du circuit d'affectation, selon le rôle actif et l'étape (proposition → acceptation → remise → restitution → clôture). */
export function AffectationActions({ aff, size = 'sm' }: { aff: Affectation; size?: 'sm' | 'md' }) {
  const { state, decideAffectation, cancelAffectation, handover, requestRestitution, returnVehicle } = useStore()
  const toast = useToast()
  const [modal, setModal] = useState<'refuse' | 'cancel' | 'handover' | 'restitution' | 'return'>()
  const managers = state.users.filter((u) => u.active && u.roles.some((g) => g.role === 'beneficiaire' && g.orgId === aff.beneficiaryOrgId))
  const [manager, setManager] = useState(aff.localManagerId ?? managers.find((u) => u.id !== state.session?.userId)?.id ?? managers[0]?.id ?? '')
  const handoverRef = state.inspections.find((i) => i.id === aff.handoverInspectionId)
  const act = (r: Result) => {
    toast.result(r)
    return r.ok
  }
  const sess = state.session
  const v = state.assets.find((a) => a.id === aff.vehicleId)
  if (!sess || !v) return null
  const isBenef = sess.role === 'beneficiaire' && sess.orgId === aff.beneficiaryOrgId
  const isOwner = sess.role === 'proprietaire' && sess.orgId === aff.ownerOrgId
  const buttons = []
  if (aff.status === 'proposee' && isBenef)
    buttons.push(
      <Button key="ok" size={size} variant="success" icon={Check} onClick={() => toast.result(decideAffectation(aff.id, true, ''))}>
        Accepter
      </Button>,
      <Button key="ko" size={size} variant="danger" icon={X} onClick={() => setModal('refuse')}>
        Refuser
      </Button>,
    )
  if (aff.status === 'proposee' && isOwner)
    buttons.push(
      <Button key="cancel" size={size} variant="ghost" icon={Undo2} onClick={() => setModal('cancel')}>
        Annuler la proposition
      </Button>,
    )
  if (aff.status === 'acceptee' && isBenef)
    buttons.push(
      <Button key="edl" size={size} variant="primary" icon={ClipboardCheck} onClick={() => setModal('handover')}>
        État des lieux de remise
      </Button>,
    )
  if (aff.status === 'active' && (isBenef || isOwner))
    buttons.push(
      <Button key="rest" size={size} icon={CornerDownLeft} onClick={() => setModal('restitution')}>
        Demander la restitution
      </Button>,
    )
  if (aff.status === 'restitution' && (isBenef || isOwner))
    buttons.push(
      <Button key="ret" size={size} variant="primary" icon={ClipboardCheck} onClick={() => setModal('return')}>
        État des lieux de restitution
      </Button>,
    )
  if (!buttons.length) return null
  return (
    <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
      {buttons}
      <ReasonModal open={modal === 'refuse'} onClose={() => setModal(undefined)} title={`Refuser l’affectation ${aff.id}`} label="Motif du refus" danger confirmLabel="Refuser" onConfirm={(r) => act(decideAffectation(aff.id, false, r))} />
      <ReasonModal open={modal === 'cancel'} onClose={() => setModal(undefined)} title={`Annuler la proposition ${aff.id}`} label="Motif" optional confirmLabel="Annuler la proposition" onConfirm={(r) => act(cancelAffectation(aff.id, r))} />
      <ReasonModal
        open={modal === 'restitution'}
        onClose={() => setModal(undefined)}
        title={`Restitution de ${aff.vehicleId}`}
        intro="La restitution sera clôturée par l’état des lieux de retour. L’historique de l’affectation est conservé."
        label="Motif de la restitution"
        confirmLabel="Demander la restitution"
        onConfirm={(r) => act(requestRestitution(aff.id, r))}
      />
      {modal === 'handover' && (
        <InspectionModal
          open
          onClose={() => setModal(undefined)}
          title="État des lieux de remise"
          vehicle={v}
          intro={`Affectation du ${fmtDate(aff.start)}${aff.end ? ` au ${fmtDate(aff.end)}` : ''} · délégation de devis ${fcfa(aff.delegationMax)} · réparations payées par le ${aff.costBearer === 'beneficiaire' ? 'bénéficiaire' : 'propriétaire'}. Cet état servira de référence à la restitution.`}
          extra={
            <Field label="Responsable local du véhicule" hint="Il suit le véhicule au quotidien et peut réceptionner les travaux que vous autorisez">
              <Select value={manager} onChange={(e) => setManager(e.target.value)}>
                {managers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} — {u.title}
                  </option>
                ))}
              </Select>
            </Field>
          }
          onSubmit={(i) => handover(aff.id, i, manager)}
        />
      )}
      {modal === 'return' && <InspectionModal open onClose={() => setModal(undefined)} title="État des lieux de restitution" intro={handoverRef ? `Comparaison point par point avec l’état des lieux de remise du ${fmtDate(handoverRef.date)} (${num(handoverRef.km)} km).` : undefined} reference={handoverRef} vehicle={v} onSubmit={(i) => returnVehicle(aff.id, i)} />}
    </div>
  )
}
