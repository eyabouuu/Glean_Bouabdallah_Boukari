import { LayoutDashboard, ShieldCheck, Users, MessageSquare, Utensils } from 'lucide-react'
import SpaceLayout from './SpaceLayout'

const items = [
  { to: '/admin', label: "Vue d'ensemble", icon: LayoutDashboard, end: true },
  { to: '/admin/validations', label: 'Validations', icon: ShieldCheck },
  { to: '/admin/utilisateurs', label: 'Utilisateurs', icon: Users },
  { to: '/admin/offres', label: 'Offres', icon: Utensils },
  { to: '/admin/sms', label: 'Journal des SMS', icon: MessageSquare },
]

export default function AdminLayout({ children }) {
  return <SpaceLayout title="Équipe Glean" subtitle="Administration" badge="Accès restreint" items={items}>{children}</SpaceLayout>
}