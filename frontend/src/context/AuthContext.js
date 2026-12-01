import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// Le backend dit "beneficiaire", le front utilise "beneficiary" partout (routes, menus)
export const ROLE_FROM_API = { beneficiaire: 'beneficiary', restaurant: 'restaurant', admin: 'admin' }

// Page d'accueil de chaque espace
export const HOME_BY_ROLE = { beneficiary: '/espace', restaurant: '/restaurant', admin: '/admin' }

export const useAuth = () => useContext(AuthContext)
