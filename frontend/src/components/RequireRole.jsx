import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// Protège une page : visiteur -> connexion, mauvais rôle -> son propre espace
export default function RequireRole({ role, children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/connexion" replace />
  if (user.role !== role) return <Navigate to={user.home} replace />
  return children
}