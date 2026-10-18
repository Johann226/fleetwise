import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Download, FileUp, Upload, XCircle } from 'lucide-react'
import { useStore } from '../store/store'
import { useToast } from '../components/toast'
import { Badge, Button, Card, CardHeader, PageHeader, Textarea } from '../components/ui'
import { VEHICLE_CATEGORIES } from '../components/forms'
import { downloadCsv } from '../lib/csv'
import { SANDBOX, fromInputDate, num, todayIso } from '../lib/format'
import { orgName } from '../lib/selectors'

const HEADERS = ['code_inventaire', 'immatriculation', 'vin', 'categorie', 'marque', 'modele', 'annee', 'energie', 'places', 'couleur', 'kilometrage', 'site', 'valeur_acquisition', 'date_acquisition']
const EXAMPLE = `${HEADERS.join(';')}
DEMO-IMP-001;DM-9101-BF;DEMOIMP0000000001;Pick-up;Toyota;Hilux double cabine;2023;Gasoil;5;Blanc;18500;Siège;24500000;15/03/2023
DEMO-IMP-002;DM-9102-BF;DEMOIMP0000000002;Berline;Toyota;Corolla;2022;Essence;5;Gris argent;42100;Siège;15800000;02/09/2022
DEMO-IMP-003;DM-9103-BF;;SUV;Renault;Duster;2021;Essence;5;Blanc;61000;Direction régionale;12900000;10/01/2021
DEMO-IMP-004;;DEMOIMP0000000004;Pick-up;Mitsubishi;L200;2020;Gasoil;2;Blanc;88000;Siège;19800000;05/05/2020
DEMO-IMP-005;DM-9102-BF;;Minibus;Toyota;Hiace;deux mille;Gasoil;15;Blanc;-50;Siège;26000000;01/01/2019`

interface Line {
  n: number
  raw: Record<string, string>
  errors: string[]
}

function parse(text: string): { lines: Line[]; header?: string } {
  const rows = text.replace(/\r/g, '').split('\n').filter((l) => l.trim())
  if (!rows.length) return { lines: [] }
  const sep = rows[0].includes(';') ? ';' : ','
  const head = rows[0].split(sep).map((h) => h.trim().toLowerCase())
  const missing = ['immatriculation', 'marque', 'modele'].filter((h) => !head.includes(h))
  if (missing.length) return { lines: [], header: `Colonnes obligatoires absentes : ${missing.join(', ')}. Utilisez le modèle fourni.` }
  return {
    lines: rows.slice(1).map((r, i) => {
      const cells = r.split(sep)
      const raw = Object.fromEntries(head.map((h, k) => [h, (cells[k] ?? '').trim()]))
      return { n: i + 2, raw, errors: [] }
    }),
  }
}

const toIso = (d: string) => {
  const m = d.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  return m ? fromInputDate(`${m[3]}-${m[2]}-${m[1]}`) : undefined
}

export default function Import() {
  const { state, addVehicle } = useStore()
  const toast = useToast()
  const nav = useNavigate()
  const [text, setText] = useState('')
  const [done, setDone] = useState<string[]>()
  const sess = state.session!
  const { lines, header } = useMemo(() => parse(text), [text])
  const checked = useMemo(() => {
    const plates = new Set(state.assets.map((a) => a.plate.toUpperCase()))
    const codes = new Set(state.assets.map((a) => a.inventoryCode).filter(Boolean))
    const seen = new Set<string>()
    return lines.map((l) => {
      const e: string[] = []
      const r = l.raw
      const plate = (r.immatriculation ?? '').toUpperCase()
      if (!plate) e.push('immatriculation manquante')
      else if (plates.has(plate)) e.push('immatriculation déjà enregistrée')
      else if (seen.has(plate)) e.push('immatriculation en double dans le fichier')
      if (plate) seen.add(plate)
      if (r.code_inventaire && codes.has(r.code_inventaire)) e.push('code d’inventaire déjà utilisé')
      if (!r.marque) e.push('marque manquante')
      if (!r.modele) e.push('modèle manquant')
      if (r.annee && !/^\d{4}$/.test(r.annee)) e.push('année invalide')
      if (r.kilometrage && !(Number(r.kilometrage) >= 0)) e.push('kilométrage invalide')
      if (r.categorie && !VEHICLE_CATEGORIES.includes(r.categorie)) e.push(`catégorie inconnue (${r.categorie})`)
      if (r.energie && !['Gasoil', 'Essence'].includes(r.energie)) e.push('énergie : Gasoil ou Essence')
      if (r.date_acquisition && !toIso(r.date_acquisition)) e.push('date au format JJ/MM/AAAA')
      return { ...l, errors: e }
    })
  }, [lines, state.assets])
  const valid = checked.filter((l) => !l.errors.length)

  const read = (f: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      setDone(undefined)
      setText(String(reader.result ?? ''))
    }
    reader.readAsText(f, 'utf-8')
  }

  const run = () => {
    const ids: string[] = []
    const errors: string[] = []
    valid.forEach((l) => {
      const r = l.raw
      const res = addVehicle(
        {
          inventoryCode: r.code_inventaire ?? '',
          plate: r.immatriculation.toUpperCase(),
          vin: (r.vin ?? '').toUpperCase(),
          category: r.categorie || 'Pick-up',
          brand: r.marque,
          model: r.modele,
          year: Number(r.annee) || new Date().getFullYear(),
          fuel: (r.energie as 'Gasoil' | 'Essence') || 'Gasoil',
          seats: Number(r.places) || 5,
          color: r.couleur || 'Blanc',
          mileage: Number(r.kilometrage) || 0,
          site: r.site || 'Siège',
          acquisitionValue: Number(r.valeur_acquisition) || 0,
          acquisitionDate: toIso(r.date_acquisition ?? '') ?? todayIso(),
        },
        'import',
      )
      if (res.ok && res.id) ids.push(res.id)
      else errors.push(`Ligne ${l.n} : ${res.message}`)
    })
    setDone(ids)
    if (ids.length) toast.success(`${ids.length} véhicule(s) importé(s) — QR codes générés`)
    if (errors.length) toast.error(errors.join(' · '))
  }

  return (
    <>
      <PageHeader title="Import de véhicules" description={`Ajout en masse au parc de ${orgName(state, sess.orgId)} depuis un fichier CSV (Excel : « Enregistrer sous » → CSV). Les lignes sont contrôlées et prévisualisées avant tout enregistrement.`} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-1">
          <CardHeader title="1. Préparer le fichier" />
          <div className="space-y-3 p-4 text-sm text-slate-600">
            <p>Séparateur « ; » ou « , », première ligne d’en-têtes. Colonnes obligatoires : immatriculation, marque, modèle. Les dates sont au format JJ/MM/AAAA.</p>
            <p className="text-xs text-slate-500">Le code d’inventaire est repris tel quel : FLEETWISE n’impose aucune nomenclature officielle.</p>
            <div className="flex flex-wrap gap-2">
              {!SANDBOX && (
                <Button icon={Download} onClick={() => downloadCsv('modele-import-vehicules', HEADERS, [])}>
                  Télécharger le modèle
                </Button>
              )}
              <Button
                onClick={() => {
                  setDone(undefined)
                  setText(EXAMPLE)
                }}
              >
                Charger un exemple (avec erreurs)
              </Button>
            </div>
          </div>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="2. Charger le fichier ou coller son contenu" />
          <div className="space-y-3 p-4">
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-line bg-white px-3 text-sm text-slate-700 shadow-sm hover:bg-slate-50">
              <FileUp className="size-4" /> Choisir un fichier CSV
              <input type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={(e) => e.target.files?.[0] && read(e.target.files[0])} />
            </label>
            <Textarea value={text} onChange={(e) => (setDone(undefined), setText(e.target.value))} className="min-h-32 font-mono text-xs" placeholder={HEADERS.join(';')} />
          </div>
        </Card>
      </div>

      {header && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-600/20 ring-inset">{header}</p>}
      {checked.length > 0 && (
        <Card className="mt-4">
          <CardHeader
            title="3. Prévisualisation et contrôle"
            subtitle={`${checked.length} ligne(s) · ${valid.length} valide(s) · ${checked.length - valid.length} en erreur (non importées)`}
            action={
              <Button variant="primary" icon={Upload} disabled={!valid.length || !!done} onClick={run}>
                Importer {num(valid.length)} véhicule(s)
              </Button>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-slate-50/70 text-left text-xs text-slate-500">
                  <th className="px-3 py-2 font-medium">Ligne</th>
                  <th className="px-3 py-2 font-medium">Contrôle</th>
                  <th className="px-3 py-2 font-medium">Code</th>
                  <th className="px-3 py-2 font-medium">Immatriculation</th>
                  <th className="px-3 py-2 font-medium">Véhicule</th>
                  <th className="px-3 py-2 font-medium">Année</th>
                  <th className="px-3 py-2 text-right font-medium">Km</th>
                </tr>
              </thead>
              <tbody>
                {checked.map((l) => (
                  <tr key={l.n} className={`border-b border-line/70 ${l.errors.length ? 'bg-red-50/40' : ''}`}>
                    <td className="tnum px-3 py-2 text-slate-500">{l.n}</td>
                    <td className="px-3 py-2">{l.errors.length ? <span className="flex items-start gap-1 text-xs text-red-700"><XCircle className="mt-0.5 size-3.5 shrink-0" />{l.errors.join(' ; ')}</span> : <Badge tone="green">Valide</Badge>}</td>
                    <td className="px-3 py-2 font-mono text-xs">{l.raw.code_inventaire || '—'}</td>
                    <td className="px-3 py-2 font-mono text-xs">{l.raw.immatriculation || '—'}</td>
                    <td className="px-3 py-2">
                      {l.raw.marque} {l.raw.modele} <span className="text-xs text-slate-400">{l.raw.categorie}</span>
                    </td>
                    <td className="tnum px-3 py-2">{l.raw.annee}</td>
                    <td className="tnum px-3 py-2 text-right">{l.raw.kilometrage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {done && done.length > 0 && (
        <Card className="mt-4 p-4">
          <div className="flex items-start gap-2 text-sm text-emerald-700">
            <CheckCircle2 className="mt-0.5 size-4" />
            <div>
              {done.length} véhicule(s) importé(s) : {done.map((id) => (
                <button key={id} onClick={() => nav(`/parc/${id}`)} className="mr-2 font-medium underline">
                  {id}
                </button>
              ))}
              — l’import est tracé dans le journal d’activité.
            </div>
          </div>
        </Card>
      )}
    </>
  )
}
