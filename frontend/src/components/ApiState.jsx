import { AlertTriangle } from 'lucide-react'

// Affiche "Chargement…" ou l'erreur de l'API, sinon le contenu
export default function ApiState({ loading, error, children }) {
  if (error) {
    return (
      <p role="alert" className="flex items-start gap-2 rounded-xl border border-sun/60 p-4 text-sm text-sun">
        <AlertTriangle size={18} className="shrink-0" />{error}
      </p>
    )
  }
  if (loading) return <p className="py-6 text-ivory/60" aria-live="polite">Chargement…</p>
  return children
}
