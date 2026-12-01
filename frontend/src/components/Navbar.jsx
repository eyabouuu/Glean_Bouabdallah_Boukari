import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import ThemeToggle from './ThemeToggle'
import { useAuth } from '../context/AuthContext'

const byRole = {
  beneficiary: [['/espace', 'Mon espace'], ['/chatbot', 'Chatbot']],
  restaurant: [['/restaurant', 'Espace restaurant']],
  admin: [['/admin', 'Administration']],
}

export default function Navbar() {
  const [solid, setSolid] = useState(false)
  const { pathname } = useLocation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  const links = [['/offres', 'Offres'], ...(user ? byRole[user.role] : [])]
  const overHero = pathname === '/' && !solid

  return (
    <header className={`fixed inset-x-0 top-0 z-50 flex items-center justify-between px-5 py-4 text-ivory transition-colors sm:px-10 ${overHero ? 'keep-dark' : ''} ${solid ? 'bg-forest/80 backdrop-blur-md' : ''}`}>
      <div className="flex items-center gap-8">
        <Link to="/" className="font-display text-2xl font-extrabold tracking-tight">Glean</Link>
        <nav className="hidden gap-6 text-sm font-medium md:flex">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'text-sun' : 'text-ivory/80 hover:text-ivory')}>{label}</NavLink>
          ))}
        </nav>
      </div>
      <div className="flex items-center gap-2 text-sm font-medium">
        <ThemeToggle />
        {user ? (
          <>
            <span className="hidden text-ivory/80 sm:inline">{user.name}</span>
            <button onClick={() => { logout(); navigate('/') }} aria-label="Se déconnecter" className="flex items-center gap-2 rounded-full border border-ivory/30 px-4 py-2 hover:bg-ivory/10">
              <LogOut size={16} /><span className="hidden sm:inline">Déconnexion</span>
            </button>
          </>
        ) : (
          <>
            <Link to="/connexion" className="hidden rounded-full border border-ivory/30 px-4 py-2 hover:bg-ivory/10 sm:block">Connexion</Link>
            <Link to="/inscription" className="rounded-full bg-ivory px-4 py-2 text-forest">Inscription</Link>
          </>
        )}
      </div>
    </header>
  )
}