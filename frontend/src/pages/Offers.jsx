import { useState } from 'react'
import { Search } from 'lucide-react'
import OfferCard from '../components/OfferCard'
import ApiState from '../components/ApiState'
import { useApi } from '../hooks/useApi'
import { byDistance } from '../lib/offers'

export default function Offers() {
  const [cat, setCat] = useState('Tous')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('distance')
  const [noGluten, setNoGluten] = useState(false)
  const { data: offers, error, loading } = useApi('/api/offers')
  const { data: categories } = useApi('/api/offers/categories')

  const list = (offers || [])
    .filter((o) => (cat === 'Tous' || o.category === cat) && (o.title + o.restaurant).toLowerCase().includes(q.toLowerCase()))
    .filter((o) => !noGluten || !o.allergens.includes('gluten'))
    .sort((a, b) => (sort === 'distance' ? byDistance(a, b) : b.qty - a.qty))
  const meals = list.reduce((s, o) => s + o.qty, 0)

  return (
    <main className="mx-auto max-w-7xl px-5 pb-24 pt-28 sm:px-10">
      <h1 className="font-display text-5xl font-extrabold sm:text-7xl">Offres du jour</h1>
      <p className="mt-3 max-w-xl text-lg text-ivory/70">Repas gratuits à récupérer ce soir près de chez vous. Tout le monde peut consulter, réclamer demande un compte bénéficiaire validé.</p>

      <div className="mt-10 rounded-2xl border border-ivory/15 bg-moss/50 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex flex-1 items-center gap-2 rounded-full border border-ivory/25 px-4 py-2" style={{ minWidth: 220 }}>
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher" placeholder="Rechercher un plat ou un restaurant" className="w-full bg-transparent text-sm outline-none placeholder:text-ivory/50" />
          </label>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Trier" className="rounded-full border border-ivory/25 bg-forest px-4 py-2 text-sm">
            <option value="distance">Plus proches d'abord</option>
            <option value="qty">Plus de repas d'abord</option>
          </select>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={noGluten} onChange={(e) => setNoGluten(e.target.checked)} />Sans gluten</label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {(categories || ['Tous']).map((c) => (
            <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${cat === c ? 'bg-ivory text-forest' : 'border border-ivory/25 hover:bg-ivory/10'}`}>{c}</button>
          ))}
        </div>
      </div>

      <ApiState loading={loading} error={error}>
        <p className="mt-6 text-ivory/70" aria-live="polite"><strong className="text-sun">{list.length}</strong> offre(s), <strong className="text-sun">{meals}</strong> repas disponibles</p>

        {list.length === 0 ? (
          <p className="mt-10 text-xl text-ivory/70">
            {offers?.length ? 'Aucune offre ne correspond. Essayez une autre catégorie ou retirez un filtre.' : "Aucune offre pour l'instant. Les restaurants publient leurs dons en fin de journée : revenez ce soir."}
          </p>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {list.map((o) => <OfferCard key={o.id} offer={o} />)}
          </div>
        )}
      </ApiState>
    </main>
  )
}
