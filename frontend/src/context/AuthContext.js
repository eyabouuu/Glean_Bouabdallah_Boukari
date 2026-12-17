import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// Comptes de démonstration, en attendant l'API de Youssef
export const DEMO_USERS = {
  beneficiary: { name: 'Sami Ben Ali', role: 'beneficiary', home: '/espace' },
  restaurant: { name: 'Pizzeria Napoli', role: 'restaurant', home: '/restaurant' },
  admin: { name: 'Administrateur', role: 'admin', home: '/admin' },
}

export const useAuth = () => useContext(AuthContext)