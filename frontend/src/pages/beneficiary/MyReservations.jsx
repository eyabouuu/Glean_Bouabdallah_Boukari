import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Check, Ticket } from 'lucide-react'
import BeneficiaryLayout from '../../components/BeneficiaryLayout'
import Card from '../../components/Card'
import Photo from '../../components/Photo'
import StatusBadge from '../../components/StatusBadge'
import { reservations as initial, offers } from '../../data/mockData'

const filters = ['Toutes', 'En cours', 'Terminées']
const ongoing = ['en attente', 'confirmée']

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
  const [list, setList] = useState(initial)
  const [filter, setFilter] = useState('Toutes')

  const confirm = (id) =>
    setList((l) => l.map((r) => (r.id === id ? { ...r, status: 'confirmée', code: 'GL-' + Math.floor(1000 + Math.random() * 9000) } : r)))

  const pending = list.find((r) => r.status === 'en attente')
  const ready = list.find((r) => r.status === 'confirmée')
  const shown = list.filter((r) => (filter === 'Toutes' ? true : filter === 'En cours' ? ongoing.includes(r.status) : !ongoing.includes(r.status)))

  return (
    <BeneficiaryLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Mes réservations</h1>
      <p className="mt-2 text-ivory/70">Présentez le code de retrait au restaurant pendant le créneau indiqué.</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {pending && (() => {
          const o = offers.find((x) => x.id === pending.offerId)
          return (
            <Card title="À confirmer" icon={Clock}>
              <StatusBadge status={pending.status} />
              <p className="mt-2 font-display text-lg font-semibold">{o.title}</p>
              <p className="text-sm text-ivory/60">{o.restaurant} · {o.distance}</p>
              <p className="mt-4 text-sm text-ivory/70">Temps restant avant que le repas passe au suivant :</p>
              <Countdown start={pending.minutesLeft * 60} />
              <button onClick={() => confirm(pending.id)} className="mt-4 flex items-center gap-2 rounded-full bg-sun px-6 py-3 font-bold text-forest"><Check size={18} />Confirmer</button>
              <p className="mt-2 text-xs text-ivory/50">Vous pouvez aussi répondre OUI au SMS reçu.</p>
            </Card>
          )
        })()}

        {ready && (() => {
          const o = offers.find((x) => x.id === ready.offerId)
          return (
            <Card title="Prêt à retirer" icon={Ticket}>
              <StatusBadge status={ready.status} />
              <p className="mt-2 font-display text-lg font-semibold">{o.title}</p>
              <p className="text-sm text-ivory/60">{o.restaurant} · retrait {o.slot}</p>
              <p className="mt-4 text-sm text-ivory/70">Code de retrait :</p>
              <p className="font-display text-5xl font-extrabold tracking-widest">{ready.code}</p>
            </Card>
          )
        })()}
      </div>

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
            {shown.map((r) => {
              const o = offers.find((x) => x.id === r.offerId)
              return (
                <li key={r.id} className="flex gap-4 rounded-xl border border-ivory/10 p-3">
                  <Photo src={o.img} alt={o.title} className="h-20 w-20 shrink-0 rounded-lg sm:w-28" />
                  <div className="flex flex-1 flex-col justify-center">
                    <div className="mb-1"><StatusBadge status={r.status} /></div>
                    <p className="font-display text-base font-semibold">{o.title}</p>
                    <p className="text-sm text-ivory/60">{o.restaurant} · via {r.canal} · {r.date}</p>
                  </div>
                  <p className="hidden self-center font-display text-xl font-extrabold tracking-widest sm:block">{r.code}</p>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </BeneficiaryLayout>
  )
}