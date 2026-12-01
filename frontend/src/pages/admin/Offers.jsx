import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Utensils } from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import Card from '../../components/Card'
import StatusBadge from '../../components/StatusBadge'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'
import { apiPatch } from '../../api/client'

const filters = [['Toutes', ''], ['Ouvertes', 'ouverte'], ['Écoulées', 'ecoulee'], ['Expirées', 'expiree'], ['Retirées', 'retiree']]

// Modération : l'admin peut retirer une offre (contenu inapproprié, erreur du restaurant…)
export default function AdminOffers() {
  const [status, setStatus] = useState('')
  const { data, error, loading, reload } = useApi(`/api/admin/offers${status ? `?status=${status}` : ''}`)
  const [msg, setMsg] = useState('')

  const withdraw = async (o) => {
    if (!window.confirm(`Retirer « ${o.title} » de ${o.restaurant} ? Les réservations en cours seront annulées.`)) return
    try {
      const r = await apiPatch(`/api/admin/offers/${o.id}/withdraw`)
      setMsg(`Offre retirée : ${r.cancelled} réservation(s) annulée(s), ${r.notified} bénéficiaire(s) prévenu(s) par SMS.`)
      reload()
    } catch (err) {
      setMsg(err.message)
    }
  }

  return (
    <AdminLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Offres</h1>
      <p className="mt-2 text-ivory/70">Toutes les offres publiées. Retirez celles qui ne respectent pas les règles.</p>
      {msg && <p role="status" className="mt-4 rounded-xl border border-ivory/20 p-3 text-sm">{msg}</p>}

      <Card title={`Offres (${data?.length ?? 0})`} icon={Utensils} className="mt-6"
        action={
          <div className="flex flex-wrap gap-2">
            {filters.map(([l, k]) => (
              <button key={l} onClick={() => setStatus(k)} aria-pressed={status === k}
                className={`rounded-full px-3 py-1 text-xs font-medium ${status === k ? 'bg-ivory text-forest' : 'border border-ivory/25'}`}>{l}</button>
            ))}
          </div>
        }>
        <ApiState loading={loading} error={error}>
          {!data?.length ? <p className="text-ivory/70">Aucune offre.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-ivory/60"><tr><th className="pb-2">Offre</th><th>Restaurant</th><th>Stock</th><th>Créneau</th><th>Statut</th><th /></tr></thead>
                <tbody>
                  {data.map((o) => (
                    <tr key={o.id} className="border-t border-ivory/10">
                      <td className="py-3 font-medium"><Link to={`/offres/${o.id}`} className="hover:underline">{o.title}</Link></td>
                      <td>{o.restaurant}</td>
                      <td>{o.qty}/{o.total}</td>
                      <td className="whitespace-nowrap">{o.slot}</td>
                      <td><StatusBadge status={o.statusLabel} /></td>
                      <td className="text-right">
                        {['ouverte', 'ecoulee'].includes(o.status) && (
                          <button onClick={() => withdraw(o)} className="rounded-full border border-ivory/30 px-3 py-1 text-xs hover:bg-ivory/10">Retirer</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ApiState>
      </Card>
    </AdminLayout>
  )
}
