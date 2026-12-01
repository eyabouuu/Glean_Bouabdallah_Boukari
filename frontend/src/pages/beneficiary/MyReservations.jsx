import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Check, Ticket, X } from 'lucide-react'
import BeneficiaryLayout from '../../components/BeneficiaryLayout'
import Card from '../../components/Card'
import Photo from '../../components/Photo'
import StatusBadge from '../../components/StatusBadge'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'
import { apiPost, apiDelete } from '../../api/client'
import { offerImage } from '../../lib/offers'

const filters = ['Toutes', 'En cours', 'Terminées']
const ongoing = ['en_attente', 'confirmee']

function Countdown({ start }) {
  const [s, setS] = useState(start)
  useEffect(() => {
    const t = setInterval(() => setS((v) => Math.max(0, v - 1)), 1000)
    return () => clearInterval(t)
  }, [])
  const mm = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return <span className="font-display text-5xl font-extrabold tabular-nums">{mm}:{ss}</span>
}

export default function MyReservations() {
  const { data, error, loading, reload } = useApi('/api/me/reservations')
  const [filter, setFilter] = useState('Toutes')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const list = data || []
  const pending = list.find((r) => r.statusKey === 'en_attente')
  const ready = list.find((r) => r.statusKey === 'confirmee')
  const shown = list.filter((r) => (filter === 'Toutes' ? true : filter === 'En cours' ? ongoing.includes(r.statusKey) : !ongoing.includes(r.statusKey)))

  // Confirmer une proposition reçue par SMS (comme répondre OUI)
  const confirm = async (r) => {
    setBusy(true)
    setMsg('')
    try {
      const res = await apiPost('/api/me/reservations', { offerId: r.offerId })
      setMsg(`Réservation confirmée. Votre code : ${res.code}`)
    } catch (err) {
      setMsg(err.message)
    } finally {
      setBusy(false)
      reload()
    }
  }

  const cancel = async (r) => {
    if (!window.confirm(`Annuler la réservation « ${r.offer} » ? Le repas sera proposé à quelqu'un d'autre.`)) return
    setBusy(true)
    setMsg('')
    try {
      await apiDelete(`/api/me/reservations/${r.id}`)
      setMsg('Réservation annulée. Merci de libérer le repas pour quelqu\'un d\'autre.')
    } catch (err) {
      setMsg(err.message)
    } finally {
      setBusy(false)
      reload()
    }
  }

  return (
    <BeneficiaryLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Mes réservations</h1>
      <p className="mt-2 text-ivory/70">Présentez le code de retrait au restaurant pendant le créneau indiqué.</p>
      {msg && <p role="status" className="mt-4 rounded-xl border border-ivory/20 p-3 text-sm">{msg}</p>}

      <ApiState loading={loading} error={error}>
        {(pending || ready) && (
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {pending && (
              <Card title="À confirmer" icon={Clock}>
                <StatusBadge status={pending.status} />
                <p className="mt-2 font-display text-lg font-semibold">{pending.offer}</p>
                <p className="text-sm text-ivory/60">{pending.restaurant} · retrait {pending.slot}</p>
                <p className="mt-4 text-sm text-ivory/70">Temps restant avant que le repas passe au suivant :</p>
                <Countdown key={`${pending.id}-${pending.minutesLeft}`} start={(pending.minutesLeft ?? 0) * 60} />
                <button onClick={() => confirm(pending)} disabled={busy} className="mt-4 flex items-center gap-2 rounded-full bg-sun px-6 py-3 font-bold text-forest disabled:opacity-60"><Check size={18} />Confirmer</button>
                <p className="mt-2 text-xs text-ivory/50">Vous pouvez aussi répondre OUI au SMS reçu.</p>
              </Card>
            )}

            {ready && (
              <Card title="Prêt à retirer" icon={Ticket}>
                <StatusBadge status={ready.status} />
                <p className="mt-2 font-display text-lg font-semibold">{ready.offer}</p>
                <p className="text-sm text-ivory/60">{ready.restaurant} · retrait {ready.slot}</p>
                <p className="mt-4 text-sm text-ivory/70">Code de retrait :</p>
                <p className="font-display text-5xl font-extrabold tracking-widest">{ready.code}</p>
              </Card>
            )}
          </div>
        )}

        <Card title="Historique" className="mt-4"
          action={
            <div className="flex gap-2">
              {filters.map((f) => (
                <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${filter === f ? 'bg-ivory text-forest' : 'border border-ivory/25'}`}>{f}</button>
              ))}
            </div>
          }>
          {shown.length === 0 ? (
            <p>Rien à afficher ici. <Link to="/offres" className="text-sun underline">Voir les offres</Link></p>
          ) : (
            <ul className="space-y-3">
              {shown.map((r) => (
                <li key={r.id} className="flex gap-4 rounded-xl border border-ivory/10 p-3">
                  <Photo src={offerImage(r)} alt={r.offer} className="h-20 w-20 shrink-0 rounded-lg sm:w-28" />
                  <div className="flex flex-1 flex-col justify-center">
                    <div className="mb-1"><StatusBadge status={r.status} /></div>
                    <Link to={`/offres/${r.offerId}`} className="font-display text-base font-semibold hover:underline">{r.offer}</Link>
                    <p className="text-sm text-ivory/60">{r.restaurant} · via {r.canal} · {r.date}</p>
                  </div>
                  <div className="flex flex-col items-end justify-center gap-2">
                    <p className="hidden font-display text-xl font-extrabold tracking-widest sm:block">{r.code}</p>
                    {ongoing.includes(r.statusKey) && (
                      <button onClick={() => cancel(r)} disabled={busy} className="flex items-center gap-1 rounded-full border border-ivory/30 px-3 py-1 text-xs hover:bg-ivory/10"><X size={12} />Annuler</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </ApiState>
    </BeneficiaryLayout>
  )
}
