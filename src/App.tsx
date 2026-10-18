import { lazy } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Empty } from './components/ui'
import Dashboard from './pages/Dashboard'

const Fleet = lazy(() => import('./pages/Fleet'))
const AssetDetail = lazy(() => import('./pages/AssetDetail'))
const Drivers = lazy(() => import('./pages/Drivers'))
const Missions = lazy(() => import('./pages/Missions'))
const Expenses = lazy(() => import('./pages/Expenses'))
const Maintenance = lazy(() => import('./pages/Maintenance'))
const Repairs = lazy(() => import('./pages/Repairs'))
const RepairDetail = lazy(() => import('./pages/RepairDetail'))
const Garages = lazy(() => import('./pages/Garages'))
const Stocks = lazy(() => import('./pages/Stocks'))
const Documents = lazy(() => import('./pages/Documents'))
const Incidents = lazy(() => import('./pages/Incidents'))
const Reports = lazy(() => import('./pages/Reports'))
const SettingsPage = lazy(() => import('./pages/Settings'))

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="parc" element={<Fleet key="vehicule" kind="vehicule" />} />
        <Route path="parc/:id" element={<AssetDetail />} />
        <Route path="equipements" element={<Fleet key="equipement" kind="equipement" />} />
        <Route path="equipements/:id" element={<AssetDetail />} />
        <Route path="conducteurs" element={<Drivers />} />
        <Route path="missions" element={<Missions />} />
        <Route path="depenses" element={<Expenses />} />
        <Route path="maintenance" element={<Maintenance />} />
        <Route path="reparations" element={<Repairs />} />
        <Route path="reparations/:id" element={<RepairDetail />} />
        <Route path="garages" element={<Garages />} />
        <Route path="stocks" element={<Stocks />} />
        <Route path="documents" element={<Documents />} />
        <Route path="incidents" element={<Incidents />} />
        <Route path="rapports" element={<Reports />} />
        <Route path="parametres" element={<SettingsPage />} />
        <Route
          path="*"
          element={
            <div className="py-10">
              <Empty title="Page introuvable" text="Cette adresse n’existe pas dans la démonstration." />
              <div className="text-center">
                <Link to="/" className="text-sm font-medium text-brand-600 hover:underline">
                  Revenir au tableau de bord
                </Link>
              </div>
            </div>
          }
        />
      </Route>
    </Routes>
  )
}
