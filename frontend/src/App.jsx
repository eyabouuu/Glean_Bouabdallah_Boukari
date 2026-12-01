import { Routes, Route, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Navbar from './components/Navbar'
import RequireRole from './components/RequireRole'
import Home from './pages/Home'
import Offers from './pages/Offers'
import OfferDetail from './pages/OfferDetail'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import Overview from './pages/beneficiary/Overview'
import MyReservations from './pages/beneficiary/MyReservations'
import Chatbot from './pages/beneficiary/Chatbot'
import Profile from './pages/beneficiary/Profile'
import Dashboard from './pages/restaurant/Dashboard'
import PublishOffer from './pages/restaurant/PublishOffer'
import Pickups from './pages/restaurant/Pickups'
import Registry from './pages/restaurant/Registry'
import Rewards from './pages/restaurant/Rewards'
import AdminDashboard from './pages/admin/Dashboard'
import Validations from './pages/admin/Validations'
import Users from './pages/admin/Users'
import SmsLog from './pages/admin/SmsLog'
import AdminOffers from './pages/admin/Offers'

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

const ben = (el) => <RequireRole role="beneficiary">{el}</RequireRole>
const resto = (el) => <RequireRole role="restaurant">{el}</RequireRole>
const admin = (el) => <RequireRole role="admin">{el}</RequireRole>

export default function App() {
  return (
    <>
      <ScrollTop />
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/offres" element={<Offers />} />
        <Route path="/offres/:id" element={<OfferDetail />} />
        <Route path="/connexion" element={<Login />} />
        <Route path="/inscription" element={<Register />} />

        <Route path="/espace" element={ben(<Overview />)} />
        <Route path="/mes-reservations" element={ben(<MyReservations />)} />
        <Route path="/chatbot" element={ben(<Chatbot />)} />
        <Route path="/mon-profil" element={ben(<Profile />)} />

        <Route path="/restaurant" element={resto(<Dashboard />)} />
        <Route path="/restaurant/publier" element={resto(<PublishOffer />)} />
        <Route path="/restaurant/retraits" element={resto(<Pickups />)} />
        <Route path="/restaurant/registre" element={resto(<Registry />)} />
        <Route path="/restaurant/recompenses" element={resto(<Rewards />)} />

        <Route path="/admin" element={admin(<AdminDashboard />)} />
        <Route path="/admin/validations" element={admin(<Validations />)} />
        <Route path="/admin/utilisateurs" element={admin(<Users />)} />
        <Route path="/admin/sms" element={admin(<SmsLog />)} />
        <Route path="/admin/offres" element={admin(<AdminOffers />)} />
      </Routes>
    </>
  )
}