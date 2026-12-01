import { useState } from 'react'
import { ScanLine, ListChecks } from 'lucide-react'
import RestaurantLayout from '../../components/RestaurantLayout'
import Card from '../../components/Card'
import PickupForm from '../../components/PickupForm'
import StatusBadge from '../../components/StatusBadge'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'

const filters = [['Toutes', null], ['À retirer', 'confirmee'], ['En attente', 'en_attente'], ['Retirées', 'retiree'], ['Expirées', 'expiree']]

export default function Pickups() {
  const { data, error, loading, reload } = useApi('/api/restaurant/reservations')
  const [filter, setFilter] = useState(null)
  const shown = (data || []).filter((r) => !filter || r.statusKey === filter)

  return (
    <RestaurantLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Valider un retrait</h1>
      <p className="mt-2 text-ivory/70">Le bénéficiaire vous montre son code (par SMS ou sur son téléphone). Saisissez-le pour enregistrer le retrait.</p>

      <Card title="Code de retrait" icon={ScanLine} className="mt-6">
        <PickupForm onDone={reload} />
        <p className="mt-3 text-xs text-ivory/50">Chaque code ne fonctionne qu'une fois, et seulement pour vos propres dons.</p>
      </Card>

      <Card title="Réservations de mes dons" icon={ListChecks} className="mt-4"
        action={
          <div className="flex flex-wrap gap-2">
            {filters.map(([l, k]) => (
              <button key={l} onClick={() => setFilter(k)} aria-pressed={filter === k}
                className={`rounded-full px-3 py-1 text-xs font-medium ${filter === k ? 'bg-ivory text-forest' : 'border border-ivory/25'}`}>{l}</button>
            ))}
          </div>
        }>
        <ApiState loading={loading} error={error}>
          {shown.length === 0 ? <p className="text-ivory/70">Aucune réservation à afficher.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="text-ivory/60"><tr><th className="pb-2">Bénéficiaire</th><th>Don</th><th>Canal</th><th>Statut</th><th>Code</th><th>Date</th></tr></thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id} className="border-t border-ivory/10">
                      <td className="py-3 font-medium">{r.who}</td>
                      <td>{r.offer}</td>
                      <td>{r.canal}</td>
                      <td><StatusBadge status={r.status} /></td>
                      <td className="font-display tracking-widest">{r.code}</td>
                      <td className="whitespace-nowrap text-ivory/70">{r.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ApiState>
        <p className="mt-3 text-xs text-ivory/50">Les codes ne s'affichent qu'une fois le repas retiré : c'est le bénéficiaire qui doit présenter le sien.</p>
      </Card>
    </RestaurantLayout>
  )
}
