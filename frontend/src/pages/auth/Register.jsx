import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Upload, ShieldCheck, CheckCircle2 } from 'lucide-react'
import Card from '../../components/Card'

const field = 'w-full rounded-xl border border-ivory/20 bg-forest px-4 py-3 outline-none focus:border-sun'
const proofTypes = ['Carte étudiante', 'CIN', 'Document attestant de la pauvreté']
const kinds = ['Restaurant', 'Boulangerie', 'Pâtisserie']
const blank = { name: '', email: '', phone: '', password: '', zone: '', lang: 'fr', proof: proofTypes[0], kind: kinds[0], hours: '' }

export default function Register() {
  const [type, setType] = useState('beneficiary')
  const [f, setF] = useState(blank)
  const [file, setFile] = useState(null)
  const [sms, setSms] = useState(true)
  const [errors, setErrors] = useState([])
  const [done, setDone] = useState(false)
  const isBen = type === 'beneficiary'
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }))

  const submit = (e) => {
    e.preventDefault()
    const errs = []
    if (!f.name.trim()) errs.push(isBen ? 'Indiquez votre nom.' : 'Indiquez le nom du commerce.')
    if (!/^\S+@\S+\.\S+$/.test(f.email)) errs.push('Adresse e-mail invalide.')
    if (!/^\+?[0-9 ]{8,15}$/.test(f.phone.trim())) errs.push('Numéro de téléphone invalide (8 chiffres minimum).')
    if (f.password.length < 8) errs.push('Mot de passe : 8 caractères minimum.')
    if (!f.zone.trim()) errs.push(isBen ? 'Indiquez votre adresse ou zone.' : "Indiquez l'adresse du commerce.")
    if (isBen) {
      if (!file) errs.push('Joignez le scan de votre justificatif.')
      else if (file.size > 5 * 1024 * 1024) errs.push('Le fichier dépasse 5 Mo.')
    }
    setErrors(errs)
    if (!errs.length) setDone(true)
  }

  if (done) {
    return (
      <main className="mx-auto max-w-xl px-5 pb-24 pt-32">
        <Card className="text-center">
          <CheckCircle2 size={44} className="mx-auto text-glean" />
          <h1 className="mt-3 font-display text-4xl font-extrabold">Demande envoyée</h1>
          <p className="mt-3 text-ivory/80">
            {isBen
              ? 'Un administrateur vérifie votre justificatif. Votre compte sera activé après validation, puis le scan sera supprimé.'
              : 'Un administrateur vérifie votre commerce. Votre compte sera activé après validation.'}
          </p>
          <Link to="/" className="mt-6 inline-block rounded-full bg-sun px-6 py-3 font-bold text-forest">Retour à l'accueil</Link>
        </Card>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-3xl px-5 pb-24 pt-28">
      <h1 className="font-display text-5xl font-extrabold">Demander un compte</h1>
      <p className="mt-2 text-ivory/70">Le site est ouvert à tous en lecture. Seules les personnes en difficulté (avec justificatif) et les commerces validés ont un compte.</p>

      <div className="mt-6 flex gap-2" role="tablist" aria-label="Type de compte">
        {[['beneficiary', 'Je cherche des repas'], ['restaurant', 'Je donne des invendus']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={type === k} onClick={() => { setType(k); setErrors([]) }}
            className={`rounded-full px-5 py-2.5 text-sm font-medium ${type === k ? 'bg-ivory text-forest' : 'border border-ivory/25'}`}>{l}</button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-4 space-y-4">
        <Card title={isBen ? 'Vos informations' : 'Votre commerce'}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="n" className="text-sm text-ivory/70">{isBen ? 'Nom complet' : 'Nom du commerce'}</label><input id="n" value={f.name} onChange={(e) => set('name', e.target.value)} className={field} /></div>
            <div><label htmlFor="p" className="text-sm text-ivory/70">Téléphone</label><input id="p" type="tel" placeholder="+216 …" value={f.phone} onChange={(e) => set('phone', e.target.value)} className={field} /></div>
            <div><label htmlFor="m" className="text-sm text-ivory/70">Adresse e-mail</label><input id="m" type="email" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} className={field} /></div>
            <div><label htmlFor="w" className="text-sm text-ivory/70">Mot de passe</label><input id="w" type="password" autoComplete="new-password" value={f.password} onChange={(e) => set('password', e.target.value)} className={field} /></div>
            <div className={isBen ? '' : 'sm:col-span-2'}><label htmlFor="z" className="text-sm text-ivory/70">{isBen ? 'Adresse ou zone' : 'Adresse du commerce'}</label><input id="z" value={f.zone} onChange={(e) => set('zone', e.target.value)} className={field} /></div>
            {isBen ? (
              <div><label htmlFor="l" className="text-sm text-ivory/70">Langue des SMS</label>
                <select id="l" value={f.lang} onChange={(e) => set('lang', e.target.value)} className={field}><option value="fr">Français</option><option value="ar">العربية</option></select></div>
            ) : (
              <>
                <div><label htmlFor="k" className="text-sm text-ivory/70">Type de commerce</label>
                  <select id="k" value={f.kind} onChange={(e) => set('kind', e.target.value)} className={field}>{kinds.map((k) => <option key={k}>{k}</option>)}</select></div>
                <div><label htmlFor="h" className="text-sm text-ivory/70">Horaires</label><input id="h" placeholder="08h00 – 22h00" value={f.hours} onChange={(e) => set('hours', e.target.value)} className={field} /></div>
              </>
            )}
          </div>
        </Card>

        {isBen && (
          <>
            <Card title="Justificatif" icon={ShieldCheck}>
              <label htmlFor="pt" className="text-sm text-ivory/70">Type de document</label>
              <select id="pt" value={f.proof} onChange={(e) => set('proof', e.target.value)} className={field}>{proofTypes.map((t) => <option key={t}>{t}</option>)}</select>
              <label htmlFor="file" className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-ivory/25 p-5 hover:border-sun">
                <Upload size={22} className="text-sun" />
                <span className="text-sm">{file ? file.name : 'Choisir le scan (image ou PDF, 5 Mo maximum)'}</span>
              </label>
              <input id="file" type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} className="sr-only" />
              <p className="mt-3 text-xs text-ivory/60">Votre document est envoyé de façon chiffrée, visible uniquement par l'administrateur, et supprimé après vérification. Seul le statut de validation est conservé.</p>
            </Card>
            <Card>
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" checked={sms} onChange={(e) => setSms(e.target.checked)} className="mt-1" />
                J'accepte de recevoir des SMS d'offres. Je pourrai me désinscrire en répondant STOP.
              </label>
            </Card>
          </>
        )}

        {errors.length > 0 && (
          <ul role="alert" className="list-disc space-y-1 rounded-2xl border border-sun/60 p-4 pl-8 text-sm text-sun">{errors.map((er) => <li key={er}>{er}</li>)}</ul>
        )}
        <button className="rounded-full bg-sun px-8 py-3.5 font-bold text-forest">Envoyer ma demande</button>
        <p className="text-sm text-ivory/70">Déjà un compte ? <Link to="/connexion" className="text-sun underline">Se connecter</Link></p>
      </form>
    </main>
  )
}