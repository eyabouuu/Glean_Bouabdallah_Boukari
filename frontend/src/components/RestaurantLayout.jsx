import { LayoutDashboard, PlusCircle, ScanLine, Users, Award } from 'lucide-react'
import SpaceLayout from './SpaceLayout'
import { useAuth } from '../context/AuthContext'
import { useApi } from '../hooks/useApi'

const items = [
  { to: '/restaurant', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { to: '/restaurant/publier', label: 'Publier un don', icon: PlusCircle },
  { to: '/restaurant/retraits', label: 'Valider un retrait', icon: ScanLine },
  { to: '/restaurant/registre', label: 'Registre bénéficiaires', icon: Users },
  { to: '/restaurant/recompenses', label: 'Récompenses', icon: Award },
]

export default function RestaurantLayout({ children }) {
  const { user } = useAuth()
  const { data } = useApi('/api/restaurant/points')
  const level = data?.level?.cur?.name
  return (
    <SpaceLayout title={user?.name} subtitle="Espace restaurateur" badge={level ? `Niveau ${level}` : null} items={items}>
      {children}
    </SpaceLayout>
  )
}
