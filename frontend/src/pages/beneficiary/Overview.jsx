import { Link } from 'react-router-dom'
import { Utensils, CalendarCheck, Ticket, Clock, Phone, MapPin, MessageCircle } from 'lucide-react'
import BeneficiaryLayout from '../../components/BeneficiaryLayout'
import Card from '../../components/Card'
import OfferCard from '../../components/OfferCard'
import Photo from '../../components/Photo'
import StatusBadge from '../../components/StatusBadge'
import { reservations, offers, beneficiary as b, km } from '../../data/mockData'

export default function Overview() {
  const active = reservations.filter((r) => ['en attente', 'confirmée'].includes(r.status))
  const today = reservations.filter((r) => r.date.startsWith("Aujourd'hui") && r.status !== 'expirée').length
  const next = active.find((r) => r.status === 'confirmée')
  const nextOffer = next && offers.find((o) => o.id === next.offerId)
  const near = offers.filter((o) => o.qty > 0).sort((a, c) => km(a.distance) - km(c.distance)).slice(0, 3)

  const stats = [
    [Utensils, 'Repas reçus', b.mealsReceived],
    [CalendarCheck, 'Aujourd\'hui', `${today} / ${b.dailyLimit}`],
    [Ticket, 'Réservations en cours', active.length],
  ]

  return (
    <BeneficiaryLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Bonjour, {b.name.split(' ')[0]}</h1>
      <p className="mt-2 text-ivory/70">Voici l'essentiel de votre espace.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {stats.map(([Icon, label, v]) => (
          <Card key={label}>
            <Icon size={20} className="text-sun" />
            <p className="mt-3 font-display text-5xl font-extrabold">{v}</p>
            <p className="text-sm text-ivory/60">{label}</p>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card title="Prochain retrait" icon={Ticket} className="lg:col-span-3">
          {next ? (
            <div className="flex gap-4">
              <Photo src={nextOffer.img} alt={nextOffer.title} className="h-28 w-28 shrink-0 rounded-xl" />
              <div>
                <StatusBadge status={next.status} />
                <p className="mt-2 font-display text-lg font-semibold">{nextOffer.title}</p>
                <p className="text-sm text-ivory/60">{nextOffer.restaurant}</p>
                <p className="mt-2 flex items-center gap-2 text-sm"><Clock size={14} />{nextOffer.slot}</p>
                <p className="mt-1 font-display text-3xl font-extrabold tracking-widest">{next.code}</p>
              </div>
            </div>
          ) : (
            <p className="text-ivory/70">Aucun retrait prévu. <Link to="/offres" className="text-sun underline">Voir les offres</Link></p>
          )}
        </Card>

        <Card title="Rappels" icon={MessageCircle} className="lg:col-span-2">
          <ul className="space-y-3 text-sm text-ivory/80">
            <li>Répondez <strong>OUI</strong> au SMS dans les <strong>30 minutes</strong>.</li>
            <li>Répondez <strong>STOP</strong> pour ne plus recevoir de SMS.</li>
            <li>Votre code de retrait est à usage unique.</li>
            <li>Maximum {b.dailyLimit} réservations par jour.</li>
          </ul>
        </Card>
      </div>

      <Card title="Offres proches de vous" icon={MapPin} className="mt-4"
        action={<Link to="/offres" className="text-sm text-sun underline">Tout voir</Link>}>
        <div className="grid gap-4 sm:grid-cols-3">
          {near.map((o) => <OfferCard key={o.id} offer={o} compact />)}
        </div>
      </Card>

      <Card title="Mes informations" icon={Phone} className="mt-4">
        <p className="text-sm text-ivory/80">{b.phone} · {b.zone} · SMS en {b.lang === 'ar' ? 'arabe' : 'français'}</p>
        <Link to="/mon-profil" className="mt-2 inline-block text-sm text-sun underline">Modifier mon profil</Link>
      </Card>
    </BeneficiaryLayout>
  )
}