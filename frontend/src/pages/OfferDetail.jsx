import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Clock, MapPin, AlertTriangle, Store, Lock } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useApi } from '../hooks/useApi'
import { apiPost } from '../api/client'
import { offerImage, byDistance } from '../lib/offers'
import Photo from '../components/Photo'
import Card from '../components/Card'
import OfferCard from '../components/OfferCard'
import ApiState from '../components/ApiState'

export default function OfferDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const isBen = user?.role === 'beneficiary'
  const { data: offer, error, loading, setData } = useApi(`/api/offers/${id}`)
  const { data: all } = useApi('/api/offers')
  const { data: me } = useApi(isBen ? '/api/me' : null)
  // Code et erreur rangés par offre : en passant à une autre offre, on repart de zéro
  const [codes, setCodes] = useState({})
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const code = codes[id]
  const claimError = errors[id]
  const setClaimError = (msg) => setErrors((e) => ({ ...e, [id]: msg }))
  const setCode = (c) => setCodes((all) => ({ ...all, [id]: c }))

  if (error || loading) {
    return (
      <main className="mx-auto max-w-6xl px-5 pb-24 pt-32 sm:px-10">
        <ApiState loading={loading} error={error} />
        <Link to="/offres" className="mt-4 inline-block text-sun underline">Retour aux offres</Link>
      </main>
    )
  }

  const qty = offer.qty
  const open = offer.status === 'ouverte' && qty > 0
  const pct = Math.round((qty / offer.total) * 100)
  const others = (all || []).filter((o) => o.id !== offer.id).sort(byDistance).slice(0, 3)

  const claim = async () => {
    if (!open || code || busy) return
    setBusy(true)
    setClaimError('')
    try {
      const r = await apiPost('/api/me/reservations', { offerId: offer.id })
      setCode(r.code)
      setData((o) => ({ ...o, qty: r.qtyLeft, status: r.qtyLeft === 0 ? 'ecoulee' : o.status }))
    } catch (err) {
      setClaimError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-5 pb-24 pt-28 sm:px-10">
      <Link to="/offres" className="text-sm text-ivory/60 hover:text-ivory">Retour aux offres</Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-2">
        <Photo src={offerImage(offer)} alt={offer.title} className="aspect-[4/5] rounded-2xl" />

        <div className="space-y-4">
          <div>
            <p className="text-ivory/70">{offer.restaurant} · {offer.category}</p>
            <h1 className="font-display text-4xl font-extrabold sm:text-5xl">{offer.title}</h1>
            {offer.desc && <p className="mt-3 text-lg text-ivory/80">{offer.desc}</p>}
          </div>

          <Card title="Retrait">
            <p className="flex items-center gap-2"><Clock size={18} className="text-sun" />Créneau : {offer.slot}</p>
            {offer.distance && <p className="mt-2 flex items-center gap-2"><MapPin size={18} className="text-sun" />À {offer.distance} de vous</p>}
            <p className="mt-2 flex items-center gap-2"><Store size={18} className="text-sun" />{offer.restaurant}{offer.address ? ` · ${offer.address}, ${offer.city}` : ''}</p>
          </Card>

          <Card title="Allergènes" icon={AlertTriangle}>
            {offer.allergens.length ? (
              <div className="flex flex-wrap gap-2">{offer.allergens.map((a) => <span key={a} className="rounded-full bg-sun px-3 py-1 text-sm font-bold text-forest">{a}</span>)}</div>
            ) : <p className="text-ivory/70">Aucun allergène déclaré.</p>}
          </Card>

          <Card>
            <p className="font-display text-4xl font-extrabold">{qty} <span className="text-xl font-semibold text-ivory/70">repas restants sur {offer.total}</span></p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-ivory/15" role="img" aria-label={`${pct} % du stock restant`}><div className="h-full bg-glean transition-all" style={{ width: `${pct}%` }} /></div>

            <div className="mt-5">
              {code ? (
                <div className="rounded-xl bg-ivory p-5 text-forest">
                  <p className="font-medium">Repas réservé. Montrez ce code au restaurant :</p>
                  <p className="font-display text-5xl font-extrabold tracking-widest">{code}</p>
                  <p className="mt-1 text-sm text-forest/70">Code à usage unique, valable pendant le créneau. Retrouvez-le dans « <Link to="/mes-reservations" className="underline">Mes réservations</Link> ».</p>
                </div>
              ) : !open ? (
                <p className="font-bold text-sun">
                  {offer.status === 'ecoulee' || qty < 1 ? 'Offre terminée : tous les repas sont partis.'
                    : offer.status === 'retiree' ? 'Cette offre a été retirée par le restaurant.'
                      : 'Le créneau de retrait de cette offre est terminé.'}
                </p>
              ) : isBen ? (
                <>
                  <button onClick={claim} disabled={busy} className="rounded-full bg-sun px-8 py-4 font-bold text-forest disabled:opacity-60">{busy ? 'Réservation…' : 'Réclamer un repas'}</button>
                  {claimError && <p role="alert" className="mt-3 font-medium text-sun">{claimError}</p>}
                  <p className="mt-2 text-sm text-ivory/60">
                    Limite : {me?.dailyLimit ?? 2} réservations par jour{me ? ` (${me.todayCount} aujourd'hui)` : ''}. Don gratuit, sans contrepartie.
                  </p>
                </>
              ) : user ? (
                <p className="text-ivory/70">Seuls les bénéficiaires validés peuvent réclamer un repas.</p>
              ) : (
                <div className="flex items-start gap-3 rounded-xl border border-ivory/20 p-4">
                  <Lock size={20} className="mt-0.5 shrink-0 text-sun" />
                  <div>
                    <p className="font-medium">Pour réclamer ce repas, connectez-vous avec un compte bénéficiaire validé.</p>
                    <div className="mt-3 flex gap-2">
                      <Link to="/connexion" className="rounded-full bg-sun px-5 py-2 text-sm font-bold text-forest">Se connecter</Link>
                      <Link to="/inscription" className="rounded-full border border-ivory/30 px-5 py-2 text-sm">Demander un compte</Link>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Card>

          <Card title="Comment ça se passe">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-ivory/80">
              <li>Vous réclamez le repas, ou vous répondez OUI au SMS.</li>
              <li>Vous recevez un code de retrait.</li>
              <li>Vous le présentez au restaurant pendant le créneau.</li>
            </ol>
          </Card>
        </div>
      </div>

      {others.length > 0 && (
        <>
          <h2 className="mt-16 font-display text-3xl font-extrabold">Autres offres près de vous</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">{others.map((o) => <OfferCard key={o.id} offer={o} compact />)}</div>
        </>
      )}
    </main>
  )
}
