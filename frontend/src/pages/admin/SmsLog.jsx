import { useState } from 'react'
import { Send, RefreshCw, Smartphone, AlertTriangle, FlaskConical } from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import Card from '../../components/Card'
import StatusBadge from '../../components/StatusBadge'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'
import { apiPost } from '../../api/client'

const field = 'rounded-full border border-ivory/25 bg-forest px-4 py-2 text-sm outline-none focus:border-sun'
const ACTIONS = {
  reservee: 'Réservation confirmée, code envoyé.',
  termine: 'Plus de portion : « Offre terminée » envoyé.',
  limite: 'Limite du jour atteinte, SMS envoyé.',
  expiree: 'Proposition expirée, SMS envoyé.',
  aucune: 'Aucune proposition en cours pour ce numéro.',
  stop: 'Désinscription enregistrée.',
  aide: "Message non compris : SMS d'aide envoyé.",
  ignore: 'Numéro inconnu ou compte inactif : rien envoyé.',
}

// Simule la réponse d'un bénéficiaire, comme si elle venait du fournisseur SMS
function Simulator({ onDone }) {
  const [from, setFrom] = useState('')
  const [body, setBody] = useState('OUI')
  const [result, setResult] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    try {
      const r = await apiPost('/api/admin/sms/simulate', { from, body })
      setResult(`${ACTIONS[r.action] || r.action}${r.code ? ` (${r.code})` : ''}`)
      onDone()
    } catch (err) {
      setResult(err.message)
    }
  }

  return (
    <Card title="Simuler une réponse SMS" icon={Send} className="mt-4">
      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <input value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Numéro de l'expéditeur" placeholder="+216 20 123 456" className={field} />
        <input value={body} onChange={(e) => setBody(e.target.value)} aria-label="Message" placeholder="OUI" className={`${field} w-28`} />
        <button className="rounded-full bg-sun px-5 py-2 text-sm font-bold text-forest">Recevoir</button>
      </form>
      {result && <p role="status" className="mt-3 text-sm text-glean">{result}</p>}
      <p className="mt-2 text-xs text-ivory/50">Pour la démo : sans vrai fournisseur SMS, tapez le numéro d'un bénéficiaire et « OUI » ou « STOP ».</p>
    </Card>
  )
}

// Bandeau : mode d'envoi (simulation / téléphone Android / Twilio) et état du téléphone
function SmsStatus() {
  const { data: s } = useApi('/api/admin/sms/status')
  if (!s) return null
  const { tone, icon: Icon, text } = s.provider === 'android'
    ? s.gateway?.ok
      ? { tone: 'border-glean/60 text-glean', icon: Smartphone, text: 'Envoi RÉEL par le téléphone Android : connecté. Les SMS partent vraiment.' }
      : { tone: 'border-sun/60 text-sun', icon: AlertTriangle, text: "Envoi réel par téléphone Android, mais le téléphone ne répond pas : les SMS échoueront. Vérifiez que l'appli est démarrée et branchée." }
    : s.provider === 'twilio'
      ? { tone: 'border-glean/60 text-glean', icon: Smartphone, text: 'Envoi RÉEL via Twilio.' }
      : { tone: 'border-ivory/25 text-ivory/80', icon: FlaskConical, text: 'Mode simulation : aucun SMS ne part réellement (SMS_PROVIDER=simulation dans le .env).' }
  return (
    <p role="status" className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-sm ${tone}`}>
      <Icon size={18} className="shrink-0" aria-hidden="true" />{text}
    </p>
  )
}

export default function SmsLog() {
  const { data, error, loading, reload } = useApi('/api/admin/sms?limit=200')
  const [dir, setDir] = useState('Tous')
  const smsLog = data || []
  const shown = smsLog.filter((s) => dir === 'Tous' || s.dir === dir)

  return (
    <AdminLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Journal des SMS</h1>
      <p className="mt-2 text-ivory/70">Traçabilité de chaque SMS envoyé ou reçu.</p>
      <SmsStatus />

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[['Envoyés', smsLog.filter((s) => s.dir === 'envoyé').length], ['Reçus', smsLog.filter((s) => s.dir === 'reçu').length], ['Échecs', smsLog.filter((s) => s.status === 'échec').length]].map(([l, v]) => (
          <Card key={l}><p className="font-display text-4xl font-extrabold">{v}</p><p className="text-sm text-ivory/60">{l}</p></Card>
        ))}
      </div>

      <Simulator onDone={reload} />

      <Card title="Messages" className="mt-4"
        action={
          <div className="flex gap-2">
            {['Tous', 'envoyé', 'reçu'].map((d) => (
              <button key={d} onClick={() => setDir(d)} aria-pressed={dir === d} className={`rounded-full px-3 py-1 text-xs font-medium ${dir === d ? 'bg-ivory text-forest' : 'border border-ivory/25'}`}>{d}</button>
            ))}
            <button onClick={reload} aria-label="Actualiser" className="rounded-full border border-ivory/25 p-1.5"><RefreshCw size={12} /></button>
          </div>
        }>
        <ApiState loading={loading} error={error}>
          {shown.length === 0 ? <p className="text-ivory/70">Aucun SMS pour l'instant.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-ivory/60"><tr><th className="pb-2">Date</th><th>Sens</th><th>Bénéficiaire</th><th>Contenu</th><th>Statut</th></tr></thead>
                <tbody>
                  {shown.map((s) => (
                    <tr key={s.id} className="border-t border-ivory/10">
                      <td className="whitespace-nowrap py-3">{s.date}</td>
                      <td><StatusBadge status={s.dir} /></td>
                      <td className="whitespace-nowrap">{s.who}</td>
                      <td className="max-w-xs" dir="auto">{s.text}</td>
                      <td><StatusBadge status={s.status} /></td>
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
