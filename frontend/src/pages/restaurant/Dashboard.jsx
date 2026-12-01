import { Link } from 'react-router-dom'
import { Plus, Users } from 'lucide-react'
import RestaurantLayout from '../../components/RestaurantLayout'
import PickupForm from '../../components/PickupForm'
import StatusBadge from '../../components/StatusBadge'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'

export default function Dashboard() {
  const { data: s, error, loading, reload } = useApi('/api/restaurant/stats')

  return (
    <RestaurantLayout>
      <ApiState loading={loading} error={error}>
        {s && (() => {
          const { cur, next, pct } = s.level
          const max = Math.max(1, ...s.week.map((w) => w.v))
          return (
            <>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-ivory/60">Tableau de bord</p>
                  <h1 className="font-display text-4xl font-extrabold sm:text-5xl">{s.name}</h1>
                </div>
                <div className="flex gap-2">
                  <Link to="/restaurant/registre" className="flex items-center gap-2 rounded-full border border-ivory/30 px-5 py-3 text-sm font-medium"><Users size={16} />Registre</Link>
                  <Link to="/restaurant/publier" className="flex items-center gap-2 rounded-full bg-sun px-5 py-3 text-sm font-bold text-forest"><Plus size={16} />Publier un don</Link>
                </div>
              </div>

              <div className="mt-8 grid gap-4 md:grid-cols-3">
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
                  <p className="mt-1 text-sm text-forest/70">repas en surplus estimés (moyenne des 7 derniers jours). Produisez un peu moins pour limiter les restes.</p>
                </div>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-5">
                <div className="rounded-3xl bg-moss p-6 md:col-span-3">
                  <h2 className="font-display text-2xl font-semibold">Repas retirés cette semaine</h2>
                  <div className="mt-6 flex h-48 items-end gap-3">
                    {s.week.map((w, i) => (
                      <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                        <span className="text-xs text-ivory/70">{w.v}</span>
                        <div className="w-full rounded-t-xl bg-glean" style={{ height: `${(w.v / max) * 75}%`, minHeight: 2 }} />
                        <span className="text-xs text-ivory/60">{w.d}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-3xl bg-moss p-6 md:col-span-2">
                  <h2 className="font-display text-2xl font-semibold">Mes derniers dons</h2>
                  {s.recent.length ? (
                    <ul className="mt-4 divide-y divide-ivory/10">
                      {s.recent.map((r) => (
                        <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                          <div><Link to={`/offres/${r.id}`} className="font-medium hover:underline">{r.title}</Link><p className="text-sm text-ivory/60">{r.left}/{r.qty} restants</p></div>
                          <StatusBadge status={r.status} />
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-4 text-ivory/70">Aucun don publié. <Link to="/restaurant/publier" className="text-sun underline">Publier le premier</Link></p>}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-moss p-6">
                <div><h2 className="font-display text-2xl font-semibold">Valider un retrait</h2><p className="text-ivory/60">Saisissez le code présenté par le bénéficiaire.</p></div>
                <PickupForm onDone={reload} />
              </div>
            </>
          )
        })()}
      </ApiState>
    </RestaurantLayout>
  )
}
