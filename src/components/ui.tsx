import { useEffect, useId, useRef } from 'react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { clsx } from 'clsx'
import { X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Tone } from '../lib/selectors'
import { photoFor } from '../lib/photos'

// ---------- Boutons ----------
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-ink-900 text-white hover:bg-ink-800 shadow-sm',
  secondary: 'bg-white text-slate-700 border border-line hover:bg-slate-50 shadow-sm',
  ghost: 'text-slate-600 hover:bg-slate-100',
  danger: 'bg-white text-red-700 border border-red-200 hover:bg-red-50',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm',
}

export function Button({ variant = 'secondary', size = 'md', icon: Icon, className, children, onClick, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md'; icon?: LucideIcon }) {
  // Protection contre le double clic : un second clic dans la demi-seconde est ignoré (pas de double enregistrement)
  const last = useRef(0)
  return (
    <button
      onClick={(e) => {
        if (Date.now() - last.current < 350) return
        last.current = Date.now()
        onClick?.(e)
      }}
      type="button"
      className={clsx(
        'inline-flex items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3.5 text-sm',
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} />}
      {children}
    </button>
  )
}

// ---------- Cartes ----------
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx('rounded-lg border border-line bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]', className)}>{children}</div>
}

export function CardHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

// ---------- Badges ----------
const TONES: Record<Tone, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  blue: 'bg-brand-50 text-brand-600 ring-brand-500/20',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  orange: 'bg-amber-50 text-amber-700 ring-amber-600/25',
  red: 'bg-red-50 text-red-700 ring-red-600/20',
  gray: 'bg-slate-100 text-slate-600 ring-slate-500/20',
}
const DOTS: Record<Tone, string> = { green: 'bg-emerald-500', blue: 'bg-brand-500', indigo: 'bg-indigo-500', orange: 'bg-amber-500', red: 'bg-red-500', gray: 'bg-slate-400' }

export function Badge({ tone = 'gray', children, dot = true }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset', TONES[tone])}>
      {dot && <span className={clsx('size-1.5 rounded-full', DOTS[tone])} />}
      {children}
    </span>
  )
}

export const toneText: Record<Tone, string> = { green: 'text-emerald-600', blue: 'text-brand-600', indigo: 'text-indigo-600', orange: 'text-amber-600', red: 'text-red-600', gray: 'text-slate-500' }
export const toneBg: Record<Tone, string> = { green: 'bg-emerald-50', blue: 'bg-brand-50', indigo: 'bg-indigo-50', orange: 'bg-amber-50', red: 'bg-red-50', gray: 'bg-slate-100' }

// ---------- Champs ----------
const fieldCls = 'h-9 w-full rounded-md border border-line bg-white px-3 text-sm text-slate-800 shadow-sm placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15'

export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input className={clsx(fieldCls, className)} {...p} />
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className={clsx(fieldCls, 'h-auto min-h-20 py-2', className)} {...p} />
export const Select = ({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select className={clsx(fieldCls, 'pr-8', className)} {...p}>
    {children}
  </select>
)

export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={clsx('block', className)}>
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-[11px] font-medium text-red-600">{error}</span> : hint && <span className="mt-1 block text-[11px] text-slate-500">{hint}</span>}
    </label>
  )
}

/** Montant en FCFA saisi avec séparateurs de milliers (182 000 et non 182000) : moins d'erreurs d'un zéro. */
export function MoneyInput({ value, onChange, className, ...p }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { value: string; onChange: (v: string) => void }) {
  const digits = value.replace(/\D/g, '')
  const shown = digits ? Number(digits).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ') : ''
  return (
    <div className="relative">
      <input {...p} inputMode="numeric" value={shown} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} className={clsx(fieldCls, 'pr-14 tnum', className)} />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate-400">FCFA</span>
    </div>
  )
}

// ---------- Superpositions ----------
function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
}

/** Garde le focus clavier dans la fenêtre et le rend à l'élément d'origine à la fermeture (WCAG 2.4.3). */
function useFocusTrap(open: boolean) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open || !box.current) return
    const back = document.activeElement as HTMLElement | null
    const sel = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    const items = () => [...(box.current?.querySelectorAll<HTMLElement>(sel) ?? [])]
    const first = box.current.querySelector<HTMLElement>('[autofocus], input:not([disabled]), textarea, select') ?? items()[0]
    first?.focus()
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const list = items()
      if (!list.length) return
      const a = list[0]
      const z = list[list.length - 1]
      if (e.shiftKey && document.activeElement === a) (e.preventDefault(), z.focus())
      else if (!e.shiftKey && document.activeElement === z) (e.preventDefault(), a.focus())
    }
    const el = box.current
    el.addEventListener('keydown', h)
    return () => {
      el.removeEventListener('keydown', h)
      back?.focus?.()
    }
  }, [open])
  return box
}

export function Modal({ open, onClose, title, subtitle, children, footer, wide }: { open: boolean; onClose: () => void; title: string; subtitle?: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEscape(open, onClose)
  const box = useFocusTrap(open)
  const tid = useId()
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/40 p-0 sm:items-center sm:p-6" onMouseDown={onClose}>
      <div ref={box} role="dialog" aria-modal aria-labelledby={tid} className={clsx('flex max-h-[92vh] w-full flex-col rounded-t-xl bg-white shadow-xl sm:rounded-xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 id={tid} className="text-base font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Fermer">
            <X className="size-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-slate-50/60 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Drawer({ open, onClose, title, subtitle, children, actions }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  useEscape(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink-950/30" onMouseDown={onClose}>
      <aside className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-slate-900">{title}</h2>
            {subtitle && <div className="mt-0.5 text-sm text-slate-500">{subtitle}</div>}
          </div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label="Fermer">
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {actions && <div className="flex flex-wrap gap-2 border-t border-line bg-slate-50/60 px-5 py-3">{actions}</div>}
      </aside>
    </div>
  )
}

// ---------- Mise en page ----------
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Kpi({ label, value, hint, icon: Icon, tone = 'blue', onClick }: { label: string; value: ReactNode; hint?: ReactNode; icon: LucideIcon; tone?: Tone; onClick?: () => void }) {
  const C = onClick ? 'button' : 'div'
  return (
    <C onClick={onClick} className={clsx('flex w-full items-start gap-2.5 rounded-lg border border-line bg-white p-3 text-left sm:gap-3 sm:p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]', onClick && 'transition hover:border-brand-500/40 hover:shadow-sm')}>
      <div className={clsx('grid size-8 shrink-0 place-items-center rounded-md sm:size-9', toneBg[tone], toneText[tone])}>
        <Icon className="size-4.5" />
      </div>
      <div className="min-w-0">
        <div className="text-xs leading-tight font-medium text-slate-500 sm:truncate">{label}</div>
        <div className="tnum mt-0.5 text-[15px] leading-snug font-semibold text-slate-900 sm:truncate sm:text-lg">{value}</div>
        {hint && <div className="mt-0.5 truncate text-xs text-slate-500">{hint}</div>}
      </div>
    </C>
  )
}

export function Empty({ title, text, icon: Icon }: { title: string; text?: string; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {Icon && <Icon className="mb-2 size-6 text-slate-300" />}
      <div className="text-sm font-medium text-slate-700">{title}</div>
      {text && <div className="mt-1 max-w-sm text-xs text-slate-500">{text}</div>}
    </div>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  const bar = useRef<HTMLDivElement>(null)
  // Sur mobile, l'onglet actif est toujours ramené dans la zone visible
  useEffect(() => {
    const el = bar.current?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (el && bar.current) bar.current.scrollTo({ left: el.offsetLeft - 16, behavior: 'smooth' })
  }, [value])
  return (
    <div ref={bar} role="tablist" className="-mx-1 flex gap-1 overflow-x-auto border-b border-line px-1 [scrollbar-width:thin]">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)} className={clsx('-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm whitespace-nowrap', value === t.id ? 'border-ink-900 font-medium text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-700')}>
          {t.label}
          {t.count !== undefined && <span className="rounded-full bg-slate-100 px-1.5 text-[11px] text-slate-600">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function DL({ items, cols = 2 }: { items: [string, ReactNode][]; cols?: 2 | 3 }) {
  return (
    <dl className={clsx('grid gap-x-6 gap-y-3', cols === 3 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2')}>
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-slate-500">{k}</dt>
          <dd className="tnum mt-0.5 truncate text-sm font-medium text-slate-800">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Timeline({ items }: { items: { date: string; label: ReactNode; by?: string }[] }) {
  if (!items.length) return <Empty title="Aucun historique" />
  return (
    <ol className="relative space-y-3 border-l border-line pl-4">
      {items.map((it, i) => (
        <li key={i} className="relative">
          <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-white bg-brand-500 ring-1 ring-brand-500/30" />
          <div className="text-sm text-slate-800">{it.label}</div>
          <div className="text-xs text-slate-500">
            {it.date}
            {it.by && ` · ${it.by}`}
          </div>
        </li>
      ))}
    </ol>
  )
}

export function AssetThumb({ hue, kind = 'vehicule', category, photo, size = 'md' }: { hue: number; kind?: 'vehicule' | 'equipement'; category: string; photo?: string; size?: 'sm' | 'md' | 'lg' }) {
  const src = photoFor({ photo, category })
  if (src)
    return (
      <div className={clsx('shrink-0 overflow-hidden bg-white', size === 'lg' ? 'aspect-[900/620] w-full rounded-md ring-1 ring-line' : size === 'sm' ? 'h-9 w-13 rounded ring-1 ring-line' : 'h-11 w-16 rounded-md ring-1 ring-line')}>
        <img src={src} alt={`${category} — photo d’illustration`} className="h-full w-full object-contain" loading="lazy" />
      </div>
    )
  const dims = size === 'lg' ? 'h-28 w-full' : size === 'sm' ? 'size-8' : 'size-10'
  const initials = category.split(/[\s-]/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  return (
    <div className={clsx('grid shrink-0 place-items-center overflow-hidden rounded-md', dims)} style={{ background: `linear-gradient(135deg, hsl(${hue} 32% 88%), hsl(${hue} 28% 76%))` }} aria-hidden>
      {size === 'lg' ? <VehicleArt kind={kind} hue={hue} /> : <span className="text-[11px] font-semibold" style={{ color: `hsl(${hue} 35% 30%)` }}>{initials}</span>}
    </div>
  )
}

function VehicleArt({ kind, hue }: { kind: 'vehicule' | 'equipement'; hue: number }) {
  const body = `hsl(${hue} 30% 38%)`
  if (kind === 'equipement')
    return (
      <svg viewBox="0 0 200 90" className="h-20">
        <rect x="40" y="30" width="110" height="38" rx="4" fill={body} />
        <rect x="58" y="16" width="40" height="18" rx="2" fill={body} opacity=".8" />
        <rect x="110" y="40" width="30" height="16" rx="2" fill="#fff" opacity=".35" />
        <rect x="30" y="68" width="130" height="8" rx="2" fill="#334155" />
      </svg>
    )
  return (
    <svg viewBox="0 0 200 90" className="h-20">
      <path d="M22 58 L40 36 Q46 30 56 30 L120 30 Q130 30 138 38 L150 50 L176 54 Q184 56 184 64 L184 68 L22 68 Z" fill={body} />
      <path d="M50 38 L58 33 L96 33 L96 48 L44 48 Z M102 33 L122 33 Q128 33 133 39 L140 48 L102 48 Z" fill="#fff" opacity=".45" />
      <circle cx="58" cy="68" r="11" fill="#1e293b" />
      <circle cx="58" cy="68" r="4" fill="#94a3b8" />
      <circle cx="150" cy="68" r="11" fill="#1e293b" />
      <circle cx="150" cy="68" r="4" fill="#94a3b8" />
    </svg>
  )
}
