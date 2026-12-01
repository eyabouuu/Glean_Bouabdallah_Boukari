import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { IMG } from '../../data/mockData'

const field = 'w-full rounded-xl border border-ivory/20 bg-forest px-4 py-3 outline-none focus:border-sun'

export default function Login() {
  const [email, setEmail] = useState('')
  const [pwd, setPwd] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const submit = async (e) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Saisissez une adresse e-mail valide.')
    if (!pwd) return setError('Saisissez votre mot de passe.')
    setError('')
    setBusy(true)
    try {
      // Le rôle (bénéficiaire, restaurant, admin) vient du compte : pas besoin de le choisir
      const user = await login(email, pwd)
      navigate(user.home)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-moss lg:block">
        <img src={IMG.bread} alt="" aria-hidden="true" onError={(e) => (e.currentTarget.style.opacity = 0)} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        <p className="absolute bottom-12 left-12 right-12 font-display text-4xl font-extrabold leading-tight text-white">Les restes d'aujourd'hui sont le repas de quelqu'un.</p>
      </div>

      <div className="flex items-center justify-center px-5 pb-12 pt-28">
        <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-ivory/15 bg-moss/50 p-7">
          <h1 className="font-display text-4xl font-extrabold">Connexion</h1>
          <p className="mt-1 text-ivory/70">Accédez à votre espace Glean.</p>

          <label htmlFor="email" className="mt-6 block text-sm text-ivory/70">Adresse e-mail</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          <label htmlFor="pwd" className="mt-4 block text-sm text-ivory/70">Mot de passe</label>
          <input id="pwd" type="password" autoComplete="current-password" value={pwd} onChange={(e) => setPwd(e.target.value)} className={field} />

          {error && <p role="alert" className="mt-3 text-sm text-sun">{error}</p>}
          <button disabled={busy} className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-sun px-6 py-3 font-bold text-forest disabled:opacity-60">
            <LogIn size={18} />{busy ? 'Connexion…' : 'Se connecter'}
          </button>

          <p className="mt-4 text-xs text-ivory/50">Vous êtes dirigé automatiquement vers votre espace : bénéficiaire, restaurateur ou administration. Un compte doit d'abord être validé par l'équipe Glean.</p>
          <p className="mt-4 text-sm text-ivory/70">Pas encore de compte ? <Link to="/inscription" className="text-sun underline">Faire une demande</Link></p>
        </form>
      </div>
    </div>
  )
}
