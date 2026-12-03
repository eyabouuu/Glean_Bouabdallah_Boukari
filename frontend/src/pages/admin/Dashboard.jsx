import { Link } from 'react-router-dom'
import {
  Utensils, Users, Leaf, Store, ShieldCheck, MessageSquare, CheckCircle2, ChevronRight,
  Activity, Trophy, Ticket, PackageOpen,
} from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import Card from '../../components/Card'
import StatCard from '../../components/StatCard'
import BarChart from '../../components/BarChart'
import StatusBadge from '../../components/StatusBadge'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'

const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const today = date.charAt(0).toUpperCase() + date.slice(1)   // "Mardi 1 décembre"
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

// Une ligne "à traiter" : icône, texte, compteur, lien
function Todo({ to, icon: Icon, count, label, urgent }) {
  return (
    <Link to={to} className="flex items-center gap-3 rounded-xl border border-ivory/10 px-4 py-3 hover:border-sun/60 hover:bg-ivory/5">
      <Icon size={18} className={urgent ? 'text-sun' : 'text-ivory/60'} aria-hidden="true" />
      <span className="flex-1 text-sm">{label}</span>
      <strong className={`font-display text-xl tabular-nums ${urgent ? 'text-sun' : ''}`}>{count}</strong>
      <ChevronRight size={16} className="text-ivory/40" aria-hidden="true" />
    </Link>
  )
}

// Entonnoir SMS : chaque étape en % des propositions envoyées
function SmsFunnel({ sms }) {
  const base = sms.proposals
  const steps = [
    ['Propositions envoyées', sms.proposals, 'bg-glean'],
    ['Réponses « OUI »', sms.yes, 'bg-glean'],
    ['Codes de retrait envoyés', sms.codes, 'bg-glean'],
  ]
  const side = [
    ['Sans réponse (expirées)', sms.expired],
    ['Désinscriptions (STOP)', sms.stop],
    ["Échecs d'envoi", sms.failed],
  ]
  return (
    <>
      <ul className="space-y-3">
        {steps.map(([l, v, c], i) => (
          <li key={l}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span>{l}</span>
              <span><strong className="tabular-nums">{v}</strong>{i > 0 && <span className="ml-2 text-ivory/55">{pct(v, base)} %</span>}</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-ivory/10">
              <div className={`h-full rounded-full ${c}`} style={{ width: `${base ? Math.min(100, pct(v, base)) : 0}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-ivory/10 pt-4 text-center">
        {side.map(([l, v]) => (
          <div key={l}><dd className="font-display text-2xl font-extrabold tabular-nums">{v}</dd><dt className="text-xs text-ivory/60">{l}</dt></div>
        ))}
      </dl>
    </>
  )
}

export default function AdminDashboard() {
  const { data: a, error, loading } = useApi('/api/admin/stats')

  return (
    <AdminLayout>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ivory/60">{today}</p>
          <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Vue d'ensemble</h1>
          <p className="mt-1 text-ivory/70">Impact de la plateforme et éléments à traiter.</p>
        </div>
        {a?.pending > 0 && (
          <Link to="/admin/validations" className="flex items-center gap-2 rounded-full bg-sun px-5 py-3 text-sm font-bold text-forest">
            <ShieldCheck size={16} />{a.pending} demande(s) à valider
          </Link>
        )}
      </div>

      <ApiState loading={loading} error={error}>
        {a && (
          <>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard icon={Utensils} label="Repas donnés" value={a.meals} hint={`+${a.mealsToday} aujourd'hui`} accent />
              <StatCard icon={Users} label="Personnes aidées" value={a.people} hint={`${a.beneficiaries} bénéficiaires actifs`} />
              <StatCard icon={Leaf} label="Nourriture sauvée" value={`${a.kg} kg`} hint="Estimation : 0,5 kg par repas" />
              <StatCard icon={Store} label="Restaurants actifs" value={a.restaurants} hint={`${a.openOffers} offre(s) en cours`} />
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-5">
              <Card title="À traiter" icon={ShieldCheck} className="lg:col-span-2">
                {a.pending === 0 && (
                  <p className="mb-3 flex items-center gap-2 rounded-xl bg-glean/15 px-4 py-3 text-sm font-medium text-glean">
                    <CheckCircle2 size={18} aria-hidden="true" />Aucune inscription en attente : tout est à jour.
                  </p>
                )}
                <div className="space-y-2">
                  <Todo to="/admin/validations" icon={ShieldCheck} count={a.pendingBeneficiaries} label="Justificatifs à vérifier" urgent={a.pendingBeneficiaries > 0} />
                  <Todo to="/admin/validations" icon={Store} count={a.pendingRestaurants} label="Commerces à valider" urgent={a.pendingRestaurants > 0} />
                  <Todo to="/admin/offres" icon={PackageOpen} count={a.openOffers} label={`Offres ouvertes (${a.openPortions} portions)`} />
                  <Todo to="/admin/offres" icon={Ticket} count={a.toPickup} label="Repas réservés, pas encore retirés" />
                </div>
              </Card>

              <Card title="Repas donnés, 7 derniers jours" className="lg:col-span-3"
                action={<span className="text-sm text-ivory/60">Total : <strong className="text-ivory">{a.week.reduce((s, w) => s + w.v, 0)}</strong></span>}>
                <BarChart data={a.week} label="Repas retirés par jour sur les 7 derniers jours" />
              </Card>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-3">
              <Card title="SMS" icon={MessageSquare} action={<Link to="/admin/sms" className="text-sm text-sun underline">Journal</Link>}>
                <SmsFunnel sms={a.sms} />
              </Card>

              <Card title="Activité récente" icon={Activity}>
                {a.recent.length === 0 ? <p className="text-sm text-ivory/70">Aucune réservation pour l'instant.</p> : (
                  <ul className="divide-y divide-ivory/10">
                    {a.recent.map((r) => (
                      <li key={r.id} className="flex items-start justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{r.who} · {r.offer}</p>
                          <p className="truncate text-xs text-ivory/55">{r.restaurant} · {r.canal} · {r.date}</p>
                        </div>
                        <StatusBadge status={r.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card title="Meilleurs donateurs" icon={Trophy}>
                {a.topRestaurants.length === 0 ? <p className="text-sm text-ivory/70">Aucun restaurant actif.</p> : (
                  <ol className="space-y-3">
                    {a.topRestaurants.map((r, i) => {
                      const best = a.topRestaurants[0].meals || 1
                      return (
                        <li key={r.name}>
                          <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="truncate"><strong className="mr-2 font-display">{i + 1}</strong>{r.name}</span>
                            <strong className="tabular-nums">{r.meals}</strong>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ivory/10">
                            <div className="h-full rounded-full bg-sun" style={{ width: `${(r.meals / best) * 100}%` }} />
                          </div>
                        </li>
                      )
                    })}
                  </ol>
                )}
              </Card>
            </div>
          </>
        )}
      </ApiState>
    </AdminLayout>
  )
}
