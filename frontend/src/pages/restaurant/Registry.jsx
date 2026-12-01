import { useState } from 'react'
import { Users, Search } from 'lucide-react'
import RestaurantLayout from '../../components/RestaurantLayout'
import Card from '../../components/Card'
import StatusBadge from '../../components/StatusBadge'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'

export default function Registry() {
  const { data, error, loading } = useApi('/api/restaurant/registry')
  const [q, setQ] = useState('')
  const list = data || []
  const shown = list.filter((r) => `${r.name} ${r.zone}`.toLowerCase().includes(q.toLowerCase()))
  const reachable = list.filter((r) => r.consent && r.status === 'validé').length

  return (
    <RestaurantLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Registre des bénéficiaires</h1>
      <p className="mt-2 text-ivory/70">Personnes inscrites autour de votre commerce. Les SMS sont envoyés par Glean : vous n'avez jamais besoin de leur numéro.</p>

      <ApiState loading={loading} error={error}>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[['Inscrits proches', list.length], ['Joignables par SMS', reachable], ['Plus proche', list[0] ? `${String(list[0].dist).replace('.', ',')} km` : '—']].map(([l, v]) => (
            <Card key={l}><p className="font-display text-4xl font-extrabold">{v}</p><p className="text-sm text-ivory/60">{l}</p></Card>
          ))}
        </div>

        <Card title={`Bénéficiaires (${shown.length})`} icon={Users} className="mt-4"
          action={
            <label className="flex items-center gap-2 rounded-full border border-ivory/25 px-3 py-1.5 text-sm"><Search size={14} />
              <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher" placeholder="Nom ou zone" className="w-32 bg-transparent outline-none placeholder:text-ivory/50" /></label>
          }>
          {shown.length === 0 ? <p className="text-ivory/70">Aucun bénéficiaire inscrit près de chez vous pour l'instant.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="text-ivory/60"><tr><th className="pb-2">Nom</th><th>Téléphone</th><th>Zone</th><th>Distance</th><th>Langue</th><th>SMS</th><th>Statut</th></tr></thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id} className="border-t border-ivory/10">
                      <td className="py-3 font-medium">{r.name}</td>
                      <td className="whitespace-nowrap text-ivory/70">{r.phone}</td>
                      <td>{r.zone}</td>
                      <td className="whitespace-nowrap">{String(r.dist).replace('.', ',')} km</td>
                      <td>{r.lang === 'ar' ? 'العربية' : 'Français'}</td>
                      <td>{r.consent ? 'Oui' : 'Non'}</td>
                      <td><StatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </ApiState>
    </RestaurantLayout>
  )
}
