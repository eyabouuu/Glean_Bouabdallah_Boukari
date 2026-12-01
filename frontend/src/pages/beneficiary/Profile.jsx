import { useState } from 'react'
import { ShieldCheck, Phone, MapPin, MessageSquare, Languages, Check } from 'lucide-react'
import BeneficiaryLayout from '../../components/BeneficiaryLayout'
import Card from '../../components/Card'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'
import { apiPatch } from '../../api/client'

const date = (d) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—')

export default function Profile() {
  const { data: b, error, loading, setData } = useApi('/api/me')
  const [phone, setPhone] = useState(null)   // null = pas encore modifié
  const [status, setStatus] = useState('')

  // Enregistre un changement et met l'affichage à jour
  const save = async (changes, local) => {
    setStatus('')
    try {
      await apiPatch('/api/me', changes)
      setData((p) => ({ ...p, ...local }))
      setStatus('Modifications enregistrées.')
      setTimeout(() => setStatus(''), 2500)
    } catch (err) {
      setStatus(err.message)
    }
  }

  const savePhone = (e) => {
    e.preventDefault()
    if (phone === null) return
    save({ phone }, { phone })
  }

  return (
    <BeneficiaryLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Mon profil</h1>
      {status && <p role="status" className="mt-4 flex items-center gap-2 text-sm text-glean"><Check size={16} />{status}</p>}

      <ApiState loading={loading} error={error}>
        {b && (
          <>
            <Card title="Statut du compte" icon={ShieldCheck} className="mt-6">
              <p className="font-bold text-glean">Compte validé le {date(b.validatedOn)}</p>
              <p className="mt-1 text-sm text-ivory/70">Votre justificatif a été vérifié par l'administrateur. Il n'est visible que par l'équipe Glean.</p>
            </Card>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Card title="Téléphone" icon={Phone}>
                <form onSubmit={savePhone} className="flex gap-2">
                  <input value={phone ?? b.phone ?? ''} onChange={(e) => setPhone(e.target.value)} type="tel" aria-label="Numéro de téléphone"
                    className="w-full rounded-xl border border-ivory/20 bg-forest px-4 py-2 outline-none focus:border-sun" />
                  <button className="rounded-full bg-sun px-4 py-2 text-sm font-bold text-forest">Enregistrer</button>
                </form>
                <p className="mt-1 text-xs text-ivory/50">Donnée sensible : jamais affichée publiquement. Les SMS d'offres arrivent sur ce numéro.</p>
              </Card>
              <Card title="Zone" icon={MapPin}>
                <p className="font-display text-xl font-semibold">{b.zone || '—'}</p>
                <p className="mt-1 text-xs text-ivory/50">Sert à vous prévenir quand une offre est proche. Pour déménager, contactez l'équipe Glean.</p>
              </Card>
            </div>

            <Card title="Messages SMS" icon={MessageSquare} className="mt-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-bold">Recevoir les SMS d'offres</p>
                  <p className="text-sm text-ivory/70">
                    {b.consent ? `Consentement enregistré le ${date(b.consentOn)}. ` : 'SMS désactivés. '}
                    Répondez STOP à un SMS pour vous désinscrire.
                  </p>
                </div>
                <button role="switch" aria-checked={b.consent} aria-label="Recevoir les SMS d'offres"
                  onClick={() => save({ smsConsent: !b.consent }, { consent: !b.consent, consentOn: b.consent ? b.consentOn : new Date().toISOString() })}
                  className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${b.consent ? 'bg-glean' : 'bg-ivory/25'}`}>
                  <span className={`absolute top-1 h-6 w-6 rounded-full bg-forest transition-all ${b.consent ? 'left-7' : 'left-1'}`} />
                </button>
              </div>
            </Card>

            <Card title="Langue des SMS" icon={Languages} className="mt-4">
              <div className="flex gap-2">
                {[['fr', 'Français'], ['ar', 'العربية']].map(([k, l]) => (
                  <button key={k} onClick={() => k !== b.lang && save({ lang: k }, { lang: k })} aria-pressed={b.lang === k}
                    className={`rounded-full px-5 py-2 text-sm font-medium ${b.lang === k ? 'bg-ivory text-forest' : 'border border-ivory/25'}`}>{l}</button>
                ))}
              </div>
            </Card>
          </>
        )}
      </ApiState>
    </BeneficiaryLayout>
  )
}
