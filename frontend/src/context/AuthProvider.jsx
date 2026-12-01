import { useState } from 'react'
import { AuthContext, DEMO_USERS } from './AuthContext'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('glean-user')) } catch { return null }
  })

  const login = (role) => {
    const u = DEMO_USERS[role]
    setUser(u)
    try { sessionStorage.setItem('glean-user', JSON.stringify(u)) } catch { /* stockage indisponible */ }
    return u
  }

  const logout = () => {
    setUser(null)
    try { sessionStorage.removeItem('glean-user') } catch { /* stockage indisponible */ }
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
}