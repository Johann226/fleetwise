import { createContext, useCallback, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { clsx } from 'clsx'
import { AlertTriangle, CheckCircle2, X } from 'lucide-react'

interface Toast {
  id: number
  kind: 'success' | 'error'
  text: string
}

const Ctx = createContext<(kind: Toast['kind'], text: string) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random()
    setItems((x) => [...x.slice(-3), { id, kind, text }])
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3800)
  }, [])
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-[60] flex flex-col items-end gap-2 sm:left-auto">
        {items.map((t) => (
          <div key={t.id} role="status" className={clsx('pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-lg border bg-white px-3.5 py-3 text-sm shadow-lg', t.kind === 'success' ? 'border-emerald-200' : 'border-red-200')}>
            {t.kind === 'success' ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-600" />}
            <div className="flex-1">
              <div className="text-slate-800">{t.text}</div>
              {t.kind === 'success' && <div className="mt-0.5 text-xs text-slate-500">Enregistré dans la démonstration</div>}
            </div>
            <button onClick={() => setItems((x) => x.filter((y) => y.id !== t.id))} className="text-slate-400 hover:text-slate-600" aria-label="Fermer">
              <X className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export function useToast() {
  const push = useContext(Ctx)
  return {
    success: (t: string) => push('success', t),
    error: (t: string) => push('error', t),
    result: (r: { ok: boolean; message?: string }, fallback = 'Opération enregistrée') => (r.ok ? push('success', r.message ?? fallback) : push('error', r.message ?? 'Erreur')),
  }
}
