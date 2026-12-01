import { Link } from 'react-router-dom'
import { MapPin, Clock } from 'lucide-react'
import Photo from './Photo'
import { offerImage } from '../lib/offers'

export default function OfferCard({ offer, compact = false }) {
  const pct = Math.round((offer.qty / offer.total) * 100)
  return (
    <Link to={`/offres/${offer.id}`} className="group relative block overflow-hidden rounded-3xl">
      <Photo src={offerImage(offer)} alt={offer.title} className={compact ? 'aspect-[16/10]' : 'aspect-[4/5]'} />
      <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/30 to-transparent" />
      <span className="absolute left-4 top-4 rounded-full bg-ivory px-3 py-1 text-xs font-bold text-forest">
        {offer.qty} repas restants
      </span>
      <div className="absolute inset-x-0 bottom-0 p-5">
        <p className="text-sm text-ivory/70">{offer.restaurant}</p>
        <h3 className="font-display text-xl font-semibold leading-snug">{offer.title}</h3>
        <div className="mt-3 flex items-center gap-4 text-xs text-ivory/80">
          <span className="flex items-center gap-1"><Clock size={14} />{offer.slot}</span>
          {offer.distance && <span className="flex items-center gap-1"><MapPin size={14} />{offer.distance}</span>}
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-ivory/20" role="img" aria-label={`${pct} % du stock restant`}>
          <div className="h-full bg-glean" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </Link>
  )
}
