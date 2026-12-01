import { Link } from 'react-router-dom'
import { Plus, Users } from 'lucide-react'
import { restaurantStats as s, levels } from '../../data/mockData'

export default function Dashboard() {
  const idx = levels.findLastIndex((l) => s.points >= l.min)
  const cur = levels[idx], next = levels[idx + 1]
  const pct = next ? ((s.points - cur.min) / (next.min - cur.min)) * 100 : 100
  const max = Math.max(...s.week.map((w) => w.v))

  return (
    <main className="mx-auto max-w-6xl px-5 pb-24 pt-28 sm:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-ivory/60">Tableau de bord</p>
          <h1 className="font-display text-5xl font-extrabold sm:text-6xl">{s.name}</h1>
        </div>
        <div className="flex gap-2">
          <Link to="/restaurant/registre" className="flex items-center gap-2 rounded-full border border-ivory/30 px-5 py-3 text-sm font-medium"><Users size={16} />Registre</Link>
          <Link to="/restaurant/publier" className="flex items-center gap-2 rounded-full bg-sun px-5 py-3 text-sm font-bold text-forest"><Plus size={16} />Publier un don</Link>
        </div>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        <div className="rounded-3xl bg-moss p-6">
          <p className="text-ivory/60">Repas donnés</p>
          <p className="font-display text-6xl font-extrabold">{s.mealsGiven}</p>
          <p className="mt-1 text-sm text-ivory/60">Taux d'écoulement : {s.sellRate} %</p>
        </div>
        <div className="rounded-3xl bg-moss p-6">
          <p className="text-ivory/60">Niveau</p>
          <p className="font-display text-6xl font-extrabold text-sun">{cur.name}</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-ivory/15"><div className="h-full bg-sun" style={{ width: `${pct}%` }} /></div>
          <p className="mt-2 text-sm text-ivory/60">{s.points} points{next ? `, encore ${next.min - s.points} pour le niveau ${next.name}` : ''}</p>
        </div>
        <div className="rounded-3xl bg-ivory p-6 text-forest">
          <p className="text-forest/70">Prévision pour demain</p>
          <p className="font-display text-6xl font-extrabold">{s.forecastTomorrow}</p>
          <p className="mt-1 text-sm text-forest/70">repas en surplus estimés. Produisez un peu moins pour limiter les restes.</p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-5">
        <div className="rounded-3xl bg-moss p-6 md:col-span-3">
          <h2 className="font-display text-2xl font-semibold">Invendus de la semaine</h2>
          <div className="mt-6 flex h-48 items-end gap-3">
            {s.week.map((w) => (
              <div key={w.d} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="text-xs text-ivory/70">{w.v}</span>
                <div className="w-full rounded-t-xl bg-glean" style={{ height: `${(w.v / max) * 75}%` }} />
                <span className="text-xs text-ivory/60">{w.d}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-3xl bg-moss p-6 md:col-span-2">
          <h2 className="font-display text-2xl font-semibold">Mes derniers dons</h2>
          <ul className="mt-4 divide-y divide-ivory/10">
            {s.recent.map((r) => (
              <li key={r.id} className="flex items-center justify-between py-3">
                <div><p className="font-medium">{r.title}</p><p className="text-sm text-ivory/60">{r.left}/{r.qty} restants</p></div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${r.status === 'ouverte' ? 'bg-glean text-forest' : 'bg-ivory/15'}`}>{r.status}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-moss p-6">
        <div><h2 className="font-display text-2xl font-semibold">Valider un retrait</h2><p className="text-ivory/60">Saisissez le code présenté par le bénéficiaire.</p></div>
        <form onSubmit={(e) => e.preventDefault()} className="flex gap-2">
          <input aria-label="Code de retrait" placeholder="GL-0000" className="w-36 rounded-full bg-forest px-4 py-3 outline-none" />
          <button className="rounded-full bg-ivory px-6 py-3 font-bold text-forest">Valider</button>
        </form>
      </div>
    </main>
  )
}