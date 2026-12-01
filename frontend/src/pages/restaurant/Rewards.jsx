import { Award, Trophy, History, Sparkles } from 'lucide-react'
import RestaurantLayout from '../../components/RestaurantLayout'
import Card from '../../components/Card'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'
import { useAuth } from '../../context/AuthContext'

const rules = [['Publier un don', 5], ['Chaque repas retiré', 10], ['Don entièrement écoulé', 20]]

export default function Rewards() {
  const { data: d, error, loading } = useApi('/api/restaurant/points')
  const { user } = useAuth()

  return (
    <RestaurantLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Récompenses</h1>
      <p className="mt-2 text-ivory/70">Chaque repas sauvé vous fait gagner des points et monter de niveau.</p>

      <ApiState loading={loading} error={error}>
        {d && (
          <>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              <Card title="Mon niveau" icon={Award} className="md:col-span-2">
                <p className="font-display text-6xl font-extrabold text-sun">{d.level.cur.name}</p>
                <div className="mt-4 h-3 overflow-hidden rounded-full bg-ivory/15"><div className="h-full bg-sun" style={{ width: `${d.level.pct}%` }} /></div>
                <p className="mt-2 text-sm text-ivory/70">
                  {d.points} points{d.level.next ? ` · encore ${d.level.next.min - d.points} pour le niveau ${d.level.next.name}` : ' · niveau maximum atteint'}
                </p>
                <ol className="mt-5 flex flex-wrap gap-2">
                  {d.levels.map((l, i) => (
                    <li key={l.name} className={`rounded-full px-4 py-1.5 text-sm ${i <= d.level.idx ? 'bg-sun font-bold text-forest' : 'border border-ivory/25 text-ivory/60'}`}>
                      {l.name} · {l.min}
                    </li>
                  ))}
                </ol>
              </Card>
              <Card title="Comment gagner" icon={Sparkles}>
                <ul className="space-y-3">
                  {rules.map(([l, p]) => (
                    <li key={l} className="flex justify-between gap-3 text-sm"><span>{l}</span><strong className="text-sun">+{p}</strong></li>
                  ))}
                </ul>
              </Card>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Card title="Historique" icon={History}>
                {d.pointsLog.length ? (
                  <ul className="divide-y divide-ivory/10">
                    {d.pointsLog.map((l, i) => (
                      <li key={i} className="flex justify-between gap-3 py-2.5 text-sm">
                        <div><p>{l.a}</p><p className="text-xs text-ivory/50">{l.t}</p></div>
                        <strong className="text-glean">+{l.p}</strong>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-ivory/70">Publiez votre premier don pour gagner vos premiers points.</p>}
              </Card>
              <Card title="Classement des commerces" icon={Trophy}>
                <ol className="space-y-2">
                  {d.leaderboard.map((r, i) => (
                    <li key={r.name} className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 ${r.name === user?.name ? 'bg-sun/15 text-sun' : ''}`}>
                      <span><strong className="mr-3 font-display">{i + 1}</strong>{r.name}</span>
                      <span className="text-sm">{r.meals} repas</span>
                    </li>
                  ))}
                </ol>
              </Card>
            </div>
          </>
        )}
      </ApiState>
    </RestaurantLayout>
  )
}
