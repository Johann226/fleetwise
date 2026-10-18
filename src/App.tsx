import { lazy } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Empty } from './components/ui'
import Dashboard from './pages/Dashboard'
import ProfileSelect from './pages/ProfileSelect'

const Fleet = lazy(() => import('./pages/Fleet'))
const Tasks = lazy(() => import('./pages/Tasks'))
const VehicleDetail = lazy(() => import('./pages/VehicleDetail'))
const Affectations = lazy(() => import('./pages/Affectations'))
const People = lazy(() => import('./pages/People'))
const Trips = lazy(() => import('./pages/Trips'))
const Expenses = lazy(() => import('./pages/Expenses'))
const Maintenance = lazy(() => import('./pages/Maintenance'))
const Repairs = lazy(() => import('./pages/Repairs'))
const RepairDetail = lazy(() => import('./pages/RepairDetail'))
const Garages = lazy(() => import('./pages/Garages'))
const Documents = lazy(() => import('./pages/Documents'))
const Incidents = lazy(() => import('./pages/Incidents'))
const Reports = lazy(() => import('./pages/Reports'))
const Journal = lazy(() => import('./pages/Journal'))
const Import = lazy(() => import('./pages/Import'))
const DriverHome = lazy(() => import('./pages/espaces/DriverHome'))
const DriverTrips = lazy(() => import('./pages/espaces/DriverTrips'))
const GarageHome = lazy(() => import('./pages/espaces/GarageHome'))
const GarageLookup = lazy(() => import('./pages/espaces/GarageLookup'))
const Admin = lazy(() => import('./pages/espaces/Admin'))

export default function App() {
  return (
    <Routes>
      <Route path="profils" element={<ProfileSelect />} />
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="a-traiter" element={<Tasks />} />
        <Route path="parc" element={<Fleet />} />
        <Route path="parc/:id" element={<VehicleDetail />} />
        <Route path="affectations" element={<Affectations />} />
        <Route path="conducteurs" element={<People />} />
        <Route path="deplacements" element={<Trips />} />
        <Route path="depenses" element={<Expenses />} />
        <Route path="maintenance" element={<Maintenance />} />
        <Route path="reparations" element={<Repairs />} />
        <Route path="reparations/:id" element={<RepairDetail />} />
        <Route path="garages" element={<Garages />} />
        <Route path="documents" element={<Documents />} />
        <Route path="incidents" element={<Incidents />} />
        <Route path="rapports" element={<Reports />} />
        <Route path="journal" element={<Journal />} />
        <Route path="import" element={<Import />} />
        <Route path="chauffeur" element={<DriverHome />} />
        <Route path="chauffeur/deplacements" element={<DriverTrips />} />
        <Route path="garage" element={<GarageHome />} />
        <Route path="garage/qr" element={<GarageLookup />} />
        <Route path="admin" element={<Admin section="home" />} />
        <Route path="admin/organisations" element={<Admin section="orgs" />} />
        <Route path="admin/comptes" element={<Admin section="users" />} />
        <Route path="admin/garages" element={<Admin section="garages" />} />
        <Route path="admin/autorisations" element={<Admin section="access" />} />
        <Route path="admin/demo" element={<Admin section="demo" />} />
        <Route
          path="*"
          element={
            <div className="py-10">
              <Empty title="Page introuvable" text="Cette adresse n’existe pas dans la démonstration." />
              <div className="text-center">
                <Link to="/" className="text-sm font-medium text-brand-600 hover:underline">
                  Revenir à l’accueil du profil
                </Link>
              </div>
            </div>
          }
        />
      </Route>
    </Routes>
  )
}
