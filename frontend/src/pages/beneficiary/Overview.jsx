import { Link } from 'react-router-dom'
import { Utensils, CalendarCheck, Ticket, Clock, Phone, MapPin, MessageCircle } from 'lucide-react'
import BeneficiaryLayout from '../../components/BeneficiaryLayout'
import Card from '../../components/Card'
import OfferCard from '../../components/OfferCard'
import Photo from '../../components/Photo'
import StatusBadge from '../../components/StatusBadge'
import StatCard from '../../components/StatCard'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'
import { offerImage } from '../../lib/offers'

export default function Overview() {
  const { data: b, error, loading } = useApi('/api/me')
  const { data: reservations } = useApi('/api/me/reservations')
  const { data: offers } = useApi('/api/offers')

  const active = (reservations || []).filter((r) => ['en_attente', 'confirmee'].includes(r.statusKey))
  const next = active.find((r) => r.statusKey === 'confirmee')
  const pending = active.find((r) => r.statusKey === 'en_attente')
  const near = (offers || []).filter((o) => o.qty > 0).slice(0, 3)

  return (
    <BeneficiaryLayout>
      <ApiState loading={loading} error={error}>
        {b && (
          <>
            <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Bonjour, {b.firstName}</h1>
            <p className="mt-2 text-ivory/70">Voici l'essentiel de votre espace.</p>

            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <StatCard icon={Utensils} label="Repas reçus" value={b.mealsReceived} hint="Depuis votre inscription" />
              <StatCard icon={CalendarCheck} label="Aujourd'hui" value={`${b.todayCount} / ${b.dailyLimit}`}
                hint={b.todayCount >= b.dailyLimit ? 'Limite atteinte, à demain !' : `Encore ${b.dailyLimit - b.todayCount} repas possible(s)`} />
              <StatCard icon={Ticket} label="Réservations en cours" value={active.length} accent={active.length > 0}
                hint={active.some((r) => r.statusKey === 'en_attente') ? 'Une proposition SMS attend votre réponse' : 'Codes à présenter au restaurant'} />
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-5">
              <Card title="Prochain retrait" icon={Ticket} className="lg:col-span-3">
                {next ? (
                  <div className="flex gap-4">
                    <Photo src={offerImage(next)} alt={next.offer} className="h-28 w-28 shrink-0 rounded-xl" />
                    <div>
                      <StatusBadge status={next.status} />
                      <p className="mt-2 font-display text-lg font-semibold">{next.offer}</p>
                      <p className="text-sm text-ivory/60">{next.restaurant}</p>
                      <p className="mt-2 flex items-center gap-2 text-sm"><Clock size={14} />{next.slot}</p>
                      <p className="mt-1 font-display text-3xl font-extrabold tracking-widest">{next.code}</p>
                    </div>
                  </div>
                ) : pending ? (
                  <div className="flex gap-4">
                    <Photo src={offerImage(pending)} alt={pending.offer} className="h-28 w-28 shrink-0 rounded-xl" />
                    <div>
                      <StatusBadge status={pending.status} />
                      <p className="mt-2 font-display text-lg font-semibold">{pending.offer}</p>
                      <p className="text-sm text-ivory/60">{pending.restaurant} · retrait {pending.slot}</p>
                      <p className="mt-1 text-sm text-ivory/80">Proposition reçue par SMS, encore {pending.minutesLeft} min pour répondre.</p>
                      <Link to="/mes-reservations" className="mt-3 inline-block rounded-full bg-sun px-5 py-2 text-sm font-bold text-forest">Confirmer ce repas</Link>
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
              {near.length ? (
                <div className="grid gap-4 sm:grid-cols-3">
                  {near.map((o) => <OfferCard key={o.id} offer={o} compact />)}
                </div>
              ) : <p className="text-ivory/70">Pas d'offre disponible pour le moment. Vous recevrez un SMS dès qu'un don est publié près de chez vous.</p>}
            </Card>

            <Card title="Mes informations" icon={Phone} className="mt-4">
              <p className="text-sm text-ivory/80">{b.phone || 'Pas de téléphone'} · {b.zone} · SMS en {b.lang === 'ar' ? 'arabe' : 'français'}{b.consent ? '' : ' (désactivés)'}</p>
              <Link to="/mon-profil" className="mt-2 inline-block text-sm text-sun underline">Modifier mon profil</Link>
            </Card>
          </>
        )}
      </ApiState>
    </BeneficiaryLayout>
  )
}
