import { LayoutDashboard, Ticket, MessageCircle, UserRound, Utensils } from 'lucide-react'
import SpaceLayout from './SpaceLayout'
import { useAuth } from '../context/AuthContext'

const items = [
  { to: '/espace', label: "Vue d'ensemble", icon: LayoutDashboard, end: true },
  { to: '/mes-reservations', label: 'Mes réservations', icon: Ticket },
  { to: '/chatbot', label: 'Trouver un repas', icon: MessageCircle },
  { to: '/offres', label: 'Toutes les offres', icon: Utensils },
  { to: '/mon-profil', label: 'Mon profil', icon: UserRound },
]

export default function BeneficiaryLayout({ children }) {
  const { user } = useAuth()
  // Seuls les comptes validés peuvent se connecter : le badge est toujours "validé"
  return (
    <SpaceLayout title={user?.name} subtitle="Espace bénéficiaire" badge="Compte validé" items={items}>
      {children}
    </SpaceLayout>
  )
}
