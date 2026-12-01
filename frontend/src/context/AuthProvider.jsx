import { useEffect, useState } from 'react'
import { AuthContext, ROLE_FROM_API, HOME_BY_ROLE } from './AuthContext'
import { apiPost, readSession, saveSession, clearSession } from '../api/client'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readSession()?.user ?? null)

  // Si le client API déconnecte (jeton expiré), on met l'interface à jour
  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener('glean:logout', onLogout)
    return () => window.removeEventListener('glean:logout', onLogout)
  }, [])

  // Vraie connexion : le serveur vérifie le mot de passe et renvoie un jeton
  const login = async (email, password) => {
    const { token, user: u } = await apiPost('/api/auth/login', { email, password })
    const role = ROLE_FROM_API[u.role]
    const session = { token, user: { id: u.id, name: u.name, email: u.email, role, home: HOME_BY_ROLE[role] } }
    saveSession(session)
    setUser(session.user)
    return session.user
  }

  const logout = () => {
    clearSession()
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
}
