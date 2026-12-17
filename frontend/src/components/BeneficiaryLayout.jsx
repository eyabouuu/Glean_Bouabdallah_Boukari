import { LayoutDashboard, Ticket, MessageCircle, UserRound, Utensils } from 'lucide-react'
import SpaceLayout from './SpaceLayout'
import { beneficiary as b } from '../data/mockData'

const items = [
  { to: '/espace', label: "Vue d'ensemble", icon: LayoutDashboard, end: true },
  { to: '/mes-reservations', label: 'Mes réservations', icon: Ticket },
  { to: '/chatbot', label: 'Trouver un repas', icon: MessageCircle },
  { to: '/offres', label: 'Toutes les offres', icon: Utensils },
  { to: '/mon-profil', label: 'Mon profil', icon: UserRound },
]

export default function BeneficiaryLayout({ children }) {
  return (
    <SpaceLayout title={b.name} subtitle="Espace bénéficiaire" badge={b.validated ? 'Compte validé' : 'En attente de validation'} items={items}>
      {children}
    </SpaceLayout>
  )
}