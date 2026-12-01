import { LayoutDashboard, PlusCircle, ScanLine, Users, Award } from 'lucide-react'
import SpaceLayout from './SpaceLayout'
import { restaurantStats as s, levelInfo } from '../data/mockData'

const items = [
  { to: '/restaurant', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { to: '/restaurant/publier', label: 'Publier un don', icon: PlusCircle },
  { to: '/restaurant/retraits', label: 'Valider un retrait', icon: ScanLine },
  { to: '/restaurant/registre', label: 'Registre bénéficiaires', icon: Users },
  { to: '/restaurant/recompenses', label: 'Récompenses', icon: Award },
]

export default function RestaurantLayout({ children }) {
  const { cur } = levelInfo(s.points)
  return (
    <SpaceLayout title={s.name} subtitle="Espace restaurateur" badge={`Niveau ${cur.name}`} items={items}>
      {children}
    </SpaceLayout>
  )
}