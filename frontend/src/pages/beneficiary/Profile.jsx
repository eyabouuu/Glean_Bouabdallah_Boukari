import { useState } from 'react'
import { ShieldCheck, Phone, MapPin, MessageSquare, Languages, Check } from 'lucide-react'
import BeneficiaryLayout from '../../components/BeneficiaryLayout'
import Card from '../../components/Card'
import { beneficiary as b } from '../../data/mockData'

export default function Profile() {
  const [sms, setSms] = useState(true)
  const [lang, setLang] = useState(b.lang)
  const [zone, setZone] = useState(b.zone)
  const [saved, setSaved] = useState(false)

  const save = (e) => {
    e.preventDefault()
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <BeneficiaryLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Mon profil</h1>

      <Card title="Statut du compte" icon={ShieldCheck} className="mt-6">
        <p className="font-bold text-glean">{b.validated ? `Compte validé le ${b.validatedOn}` : 'En attente de validation'}</p>
        <p className="mt-1 text-sm text-ivory/70">Votre justificatif (carte étudiante, CIN ou document) a été vérifié par l'administrateur, puis supprimé. Seul le statut de validation est conservé.</p>
      </Card>

      <form onSubmit={save} className="mt-4 grid gap-4 sm:grid-cols-2">
        <Card title="Téléphone" icon={Phone}>
          <p className="font-display text-2xl font-semibold">{b.phone}</p>
          <p className="mt-1 text-xs text-ivory/50">Donnée sensible : jamais affichée publiquement.</p>
        </Card>
        <Card title="Zone" icon={MapPin}>
          <input value={zone} onChange={(e) => setZone(e.target.value)} aria-label="Adresse ou zone" className="w-full rounded-xl border border-ivory/20 bg-forest px-4 py-2 outline-none focus:border-sun" />
          <p className="mt-1 text-xs text-ivory/50">Sert à vous prévenir quand une offre est proche.</p>
        </Card>
        <div className="sm:col-span-2">
          <button className="flex items-center gap-2 rounded-full bg-sun px-6 py-3 font-bold text-forest">Enregistrer</button>
          {saved && <p role="status" className="mt-2 flex items-center gap-2 text-sm text-glean"><Check size={16} />Modifications enregistrées (démo).</p>}
        </div>
      </form>

      <Card title="Messages SMS" icon={MessageSquare} className="mt-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-bold">Recevoir les SMS d'offres</p>
            <p className="text-sm text-ivory/70">Consentement enregistré le {b.consentOn}. Répondez STOP à un SMS pour vous désinscrire.</p>
          </div>
          <button role="switch" aria-checked={sms} aria-label="Recevoir les SMS d'offres" onClick={() => setSms(!sms)}
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${sms ? 'bg-glean' : 'bg-ivory/25'}`}>
            <span className={`absolute top-1 h-6 w-6 rounded-full bg-forest transition-all ${sms ? 'left-7' : 'left-1'}`} />
          </button>
        </div>
      </Card>

      <Card title="Langue des SMS" icon={Languages} className="mt-4">
        <div className="flex gap-2">
          {[['fr', 'Français'], ['ar', 'العربية']].map(([k, l]) => (
            <button key={k} onClick={() => setLang(k)} aria-pressed={lang === k}
              className={`rounded-full px-5 py-2 text-sm font-medium ${lang === k ? 'bg-ivory text-forest' : 'border border-ivory/25'}`}>{l}</button>
          ))}
        </div>
      </Card>
    </BeneficiaryLayout>
  )
}