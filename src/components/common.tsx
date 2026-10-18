import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { clsx } from 'clsx'
import QRCode from 'qrcode'
import { Check, Download, Lock, Search } from 'lucide-react'
import type { AffectationStatus, Asset, RepairStatus } from '../data/types'
import { AFF_LABEL, AFF_TONE, MAINT_LABEL, MAINT_TONE, REPAIR_LABEL, REPAIR_TONE, STATUS_LABEL, STATUS_TONE, assetPath } from '../lib/selectors'
import type { MaintStatus } from '../lib/selectors'
import { downloadCsv } from '../lib/csv'
import { SANDBOX } from '../lib/format'
import type { CsvCell } from '../lib/csv'
import { useToast } from './toast'
import { Badge, Button, Empty, Input, Modal, Textarea } from './ui'

export function AssetLink({ asset, id, sub = true }: { asset?: Asset; id?: string; sub?: boolean }) {
  if (!asset) return <span className="text-slate-500">{id ?? '—'}</span>
  return (
    <Link to={assetPath(asset)} onClick={(e) => e.stopPropagation()} className="group block min-w-0">
      <span className="font-medium text-slate-800 group-hover:text-brand-600 group-hover:underline">{asset.id}</span>
      {sub && (
        <span className="block truncate text-xs text-slate-500">
          {asset.brand} {asset.model} · {asset.plate}
        </span>
      )}
    </Link>
  )
}

export const AssetStatusBadge = ({ status }: { status: Asset['status'] }) => <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
export const RepairBadge = ({ status }: { status: RepairStatus }) => <Badge tone={REPAIR_TONE[status]}>{REPAIR_LABEL[status]}</Badge>
export const AffBadge = ({ status }: { status: AffectationStatus }) => <Badge tone={AFF_TONE[status]}>{AFF_LABEL[status]}</Badge>
export const MaintBadge = ({ status }: { status: MaintStatus }) => <Badge tone={MAINT_TONE[status]}>{MAINT_LABEL[status]}</Badge>

export function ExportButton({ filename, headers, rows, label = 'Exporter (CSV)' }: { filename: string; headers: string[]; rows: () => CsvCell[][]; label?: string }) {
  const toast = useToast()
  if (SANDBOX) return null
  return (
    <Button
      icon={Download}
      onClick={() => {
        const data = rows()
        if (!data.length) return toast.error('Aucune ligne à exporter avec ces filtres.')
        downloadCsv(filename, headers, data)
        toast.success(`${data.length} ligne${data.length > 1 ? 's' : ''} exportée${data.length > 1 ? 's' : ''} au format CSV`)
      }}
    >
      {label}
    </Button>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Rechercher…' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative w-full sm:w-64">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-9" />
    </div>
  )
}

/** Confirmation : la fenêtre ne se ferme que si l'action a réussi (sinon le message d'erreur reste visible). */
export function ConfirmModal({ open, onClose, onConfirm, title, children, confirmLabel = 'Confirmer', danger }: { open: boolean; onClose: () => void; onConfirm: () => boolean | void; title: string; children: ReactNode; confirmLabel?: string; danger?: boolean }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              if (onConfirm() !== false) onClose()
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm text-slate-600">{children}</div>
    </Modal>
  )
}

/** Fenêtre qui exige un motif écrit (refus, annulation, restitution…) : le motif est tracé dans le journal. */
export function ReasonModal({ open, onClose, onConfirm, title, label = 'Motif', confirmLabel = 'Confirmer', danger, intro, optional }: { open: boolean; onClose: () => void; onConfirm: (reason: string) => boolean | void; title: string; label?: string; confirmLabel?: string; danger?: boolean; intro?: ReactNode; optional?: boolean }) {
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const close = () => {
    setText('')
    setErr('')
    onClose()
  }
  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Annuler
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              if (!optional && !text.trim()) return setErr('Ce champ est obligatoire : il est conservé dans le journal d’activité.')
              if (onConfirm(text.trim()) !== false) close()
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {intro && <div className="mb-3 text-sm text-slate-600">{intro}</div>}
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600">
          {label}
          {!optional && ' *'}
        </span>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} autoFocus />
      </label>
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
    </Modal>
  )
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: 'red' | 'green' | 'orange' }) {
  return (
    <div className="rounded-md border border-line px-3 py-2">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`tnum mt-0.5 text-sm font-semibold ${tone === 'red' ? 'text-red-600' : tone === 'green' ? 'text-emerald-600' : tone === 'orange' ? 'text-amber-600' : 'text-slate-900'}`}>{value}</div>
    </div>
  )
}

/** Frise d'étapes (affectation, réparation). */
export function Steps({ steps, current, failed }: { steps: readonly string[]; current: number; failed?: boolean }) {
  const pos = Math.min(current, steps.length - 1)
  return (
    <>
    {/* Mobile : étape courante et barre de progression, sans frise tronquée */}
    <div className="sm:hidden">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-slate-800">{current >= steps.length ? 'Toutes les étapes sont terminées' : `Étape ${pos + 1} sur ${steps.length} : ${steps[pos]}`}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={Math.min(current, steps.length)}>
        <div className={clsx('h-full rounded-full', failed ? 'bg-red-600' : 'bg-emerald-600')} style={{ width: `${(Math.min(current, steps.length) / steps.length) * 100}%` }} />
      </div>
      {current < steps.length - 1 && <div className="mt-1 text-[11px] text-slate-500">Ensuite : {steps[pos + 1]}</div>}
    </div>
    <ol className="hidden gap-1 overflow-x-auto pb-1 sm:flex">
      {steps.map((label, i) => {
        const done = i < current
        const now = i === current
        return (
          <li key={label} className="flex min-w-[88px] flex-1 flex-col items-center gap-1 text-center">
            <span className={clsx('grid size-6 place-items-center rounded-full text-[11px] font-semibold ring-1', done ? 'bg-emerald-600 text-white ring-emerald-600' : now ? (failed ? 'bg-red-600 text-white ring-red-600' : 'bg-ink-900 text-white ring-ink-900') : 'bg-white text-slate-400 ring-line')}>{done ? <Check className="size-3.5" /> : i + 1}</span>
            <span className={clsx('text-[11px] leading-tight', now ? 'font-medium text-slate-800' : done ? 'text-slate-600' : 'text-slate-400')}>{label}</span>
          </li>
        )
      })}
    </ol>
    </>
  )
}

/** QR code réel (bibliothèque qrcode) : il ne porte qu'un jeton opaque, jamais de donnée du véhicule. */
export function QrImage({ token, size = 160 }: { token: string; size?: number }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    QRCode.toDataURL(`fleetwise:v:${token}`, { margin: 1, width: size * 2, errorCorrectionLevel: 'M' }).then(setSrc, () => setSrc(''))
  }, [token, size])
  return src ? <img src={src} width={size} height={size} alt={`QR code du véhicule (jeton ${token})`} className="rounded bg-white" /> : <div style={{ width: size, height: size }} className="rounded bg-slate-100" />
}

export function Denied({ text = 'Ce contenu ne fait pas partie du périmètre du profil actif.' }: { text?: string }) {
  return (
    <div className="py-10">
      <Empty icon={Lock} title="Accès non autorisé" text={text} />
      <div className="text-center">
        <Link to="/profils" className="text-sm font-medium text-brand-600 hover:underline">
          Changer de profil
        </Link>
      </div>
    </div>
  )
}

/** Mention rappelant qu'une fonction est simulée dans la démonstration. */
export function Simulated({ children }: { children: ReactNode }) {
  return <p className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-[11px] text-slate-500 ring-1 ring-line ring-inset">Simulation — {children}</p>
}
