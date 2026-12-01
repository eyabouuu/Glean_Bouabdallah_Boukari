import { Link } from 'react-router-dom'
import { Utensils, Users, Leaf, Store, ShieldCheck, MessageSquare } from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import Card from '../../components/Card'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'

export default function AdminDashboard() {
  const { data: a, error, loading } = useApi('/api/admin/stats')

  return (
    <AdminLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Vue d'ensemble</h1>
      <p className="mt-2 text-ivory/70">Impact de la plateforme et éléments à traiter.</p>

      <ApiState loading={loading} error={error}>
        {a && (() => {
          const max = Math.max(1, ...a.week.map((w) => w.v))
          const sent = Math.max(1, a.sms.sent)
          const bars = [['Envoyés', a.sms.sent, 'bg-ivory/60'], ['Confirmés (OUI)', a.sms.yes, 'bg-glean'], ['Propositions expirées', a.sms.expired, 'bg-sun'], ['STOP', a.sms.stop, 'bg-ivory/30']]
          return (
            <>
              <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[[Utensils, 'Repas donnés', a.meals], [Users, 'Personnes aidées', a.people], [Leaf, 'kg sauvés (estimation)', a.kg], [Store, 'Restaurants actifs', a.restaurants]].map(([Icon, l, v]) => (
                  <Card key={l}><Icon size={20} className="text-sun" /><p className="mt-2 font-display text-5xl font-extrabold">{v.toLocaleString('fr-FR')}</p><p className="text-sm text-ivory/60">{l}</p></Card>
                ))}
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-5">
                <Card title="À traiter" icon={ShieldCheck} className="lg:col-span-2">
                  <p className="font-display text-5xl font-extrabold text-sun">{a.pending}</p>
                  <p className="text-sm text-ivory/70">inscription(s) en attente de validation · {a.beneficiaries} bénéficiaires actifs · {a.openOffers} offre(s) ouverte(s).</p>
                  <Link to="/admin/validations" className="mt-4 inline-block rounded-full bg-sun px-5 py-2.5 text-sm font-bold text-forest">Traiter les demandes</Link>
                </Card>
                <Card title="Repas donnés cette semaine" className="lg:col-span-3">
                  <div className="flex h-44 items-end gap-3">
                    {a.week.map((w, i) => (
                      <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                        <span className="text-xs text-ivory/70">{w.v}</span>
                        <div className="w-full rounded-t-lg bg-glean" style={{ height: `${(w.v / max) * 75}%`, minHeight: 2 }} />
                        <span className="text-xs text-ivory/60">{w.d}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              <Card title="SMS" icon={MessageSquare} className="mt-4" action={<Link to="/admin/sms" className="text-sm text-sun underline">Ouvrir le journal</Link>}>
                <ul className="space-y-3">
                  {bars.map(([l, v, c]) => (
                    <li key={l}>
                      <div className="flex justify-between text-sm"><span>{l}</span><strong>{v}</strong></div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-ivory/15"><div className={`h-full ${c}`} style={{ width: `${Math.min(100, (v / sent) * 100)}%` }} /></div>
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          )
        })()}
      </ApiState>
    </AdminLayout>
  )
}
