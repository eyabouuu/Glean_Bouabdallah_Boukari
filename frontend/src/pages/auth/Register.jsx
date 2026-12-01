import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Upload, ShieldCheck, CheckCircle2, MapPin, LocateFixed } from 'lucide-react'
import Card from '../../components/Card'
import { apiPost } from '../../api/client'
import { CITIES } from '../../data/cities'

const field = 'w-full rounded-xl border border-ivory/20 bg-forest px-4 py-3 outline-none focus:border-sun'
// Libellé affiché -> valeur attendue par l'API
const proofTypes = [['carte_etudiant', 'Carte étudiante'], ['cin', 'CIN'], ['autre', 'Document attestant de la pauvreté']]
const blank = {
  firstName: '', lastName: '', birthDate: '', cin: '',
  restaurantName: '', managerName: '', taxId: '', hours: '',
  email: '', phone: '', password: '', city: CITIES[0].name, address: '', lang: 'fr', proof: proofTypes[0][0],
}

function Field({ id, label, className = '', ...props }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm text-ivory/70">{label}</label>
      <input id={id} className={field} {...props} />
    </div>
  )
}

export default function Register() {
  const [type, setType] = useState('beneficiary')
  const [f, setF] = useState(blank)
  const [file, setFile] = useState(null)
  const [sms, setSms] = useState(true)
  const [gps, setGps] = useState(null)          // position exacte si l'utilisateur l'a partagée
  const [gpsMsg, setGpsMsg] = useState('')
  const [errors, setErrors] = useState([])
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const isBen = type === 'beneficiary'
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }))
  const bind = (k) => ({ value: f[k], onChange: (e) => set(k, e.target.value) })

  const locate = () => {
    if (!navigator.geolocation) return setGpsMsg("Votre navigateur ne permet pas la géolocalisation.")
    setGpsMsg('Recherche de votre position…')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGps({ lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) })
        setGpsMsg('Position exacte enregistrée.')
      },
      () => setGpsMsg('Position refusée : le centre de la ville choisie sera utilisé.'),
      { timeout: 10000 },
    )
  }

  const validate = () => {
    const errs = []
    if (isBen) {
      if (!f.firstName.trim() || !f.lastName.trim()) errs.push('Indiquez votre prénom et votre nom.')
      if (!f.birthDate) errs.push('Indiquez votre date de naissance.')
      if (!/^\d{8}$/.test(f.cin)) errs.push('Le numéro de CIN doit contenir 8 chiffres.')
      if (!file) errs.push('Joignez le scan de votre justificatif.')
      else if (file.size > 5 * 1024 * 1024) errs.push('Le fichier dépasse 5 Mo.')
    } else {
      if (!f.restaurantName.trim()) errs.push('Indiquez le nom du commerce.')
      if (!f.managerName.trim()) errs.push('Indiquez le nom du responsable.')
      if (!f.taxId.trim()) errs.push('Indiquez le matricule fiscal ou le registre de commerce.')
    }
    if (!/^\S+@\S+\.\S+$/.test(f.email)) errs.push('Adresse e-mail invalide.')
    if (!/^\+?[0-9 ]{8,15}$/.test(f.phone.trim())) errs.push('Numéro de téléphone invalide (8 chiffres minimum).')
    if (f.password.length < 8) errs.push('Mot de passe : 8 caractères minimum.')
    if (!f.address.trim()) errs.push(isBen ? 'Indiquez votre adresse ou quartier.' : "Indiquez l'adresse du commerce.")
    return errs
  }

  const submit = async (e) => {
    e.preventDefault()
    const errs = validate()
    setErrors(errs)
    if (errs.length) return

    const city = CITIES.find((c) => c.name === f.city)
    const form = new FormData()
    const add = (k, v) => form.append(k, v)
    add('role', isBen ? 'beneficiaire' : 'restaurant')
    add('email', f.email.trim())
    add('phone', f.phone.trim())
    add('password', f.password)
    add('address', f.address.trim())
    add('city', f.city)
    add('latitude', gps?.lat ?? city.lat)
    add('longitude', gps?.lng ?? city.lng)
    if (isBen) {
      add('firstName', f.firstName.trim())
      add('lastName', f.lastName.trim())
      add('birthDate', f.birthDate)
      add('cin', f.cin)
      add('proofType', f.proof)
      add('lang', f.lang)
      add('smsConsent', sms ? 'true' : 'false')
      add('proofFile', file)
    } else {
      add('restaurantName', f.restaurantName.trim())
      add('managerName', f.managerName.trim())
      add('taxId', f.taxId.trim())
      add('openingHours', f.hours.trim())
    }

    setBusy(true)
    try {
      await apiPost('/api/auth/register', form)
      setDone(true)
    } catch (err) {
      setErrors([err.message])
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <main className="mx-auto max-w-xl px-5 pb-24 pt-32">
        <Card className="text-center">
          <CheckCircle2 size={44} className="mx-auto text-glean" />
          <h1 className="mt-3 font-display text-4xl font-extrabold">Demande envoyée</h1>
          <p className="mt-3 text-ivory/80">
            {isBen
              ? 'Un administrateur vérifie votre justificatif. Vous pourrez vous connecter dès que votre compte sera validé.'
              : 'Un administrateur vérifie votre commerce. Vous pourrez vous connecter dès que votre compte sera validé.'}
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
          <button key={k} type="button" role="tab" aria-selected={type === k} onClick={() => { setType(k); setErrors([]) }}
            className={`rounded-full px-5 py-2.5 text-sm font-medium ${type === k ? 'bg-ivory text-forest' : 'border border-ivory/25'}`}>{l}</button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
        <Card title={isBen ? 'Vos informations' : 'Votre commerce'}>
          <div className="grid gap-4 sm:grid-cols-2">
            {isBen ? (
              <>
                <Field id="fn" label="Prénom" autoComplete="given-name" {...bind('firstName')} />
                <Field id="ln" label="Nom" autoComplete="family-name" {...bind('lastName')} />
                <Field id="bd" label="Date de naissance" type="date" {...bind('birthDate')} />
                <Field id="cin" label="Numéro de CIN (8 chiffres)" inputMode="numeric" maxLength={8} {...bind('cin')} />
              </>
            ) : (
              <>
                <Field id="rn" label="Nom du commerce" {...bind('restaurantName')} />
                <Field id="mn" label="Nom du responsable" autoComplete="name" {...bind('managerName')} />
                <Field id="tx" label="Matricule fiscal / registre de commerce" {...bind('taxId')} />
                <Field id="h" label="Horaires" placeholder="08h00 – 22h00" {...bind('hours')} />
              </>
            )}
            <Field id="p" label="Téléphone" type="tel" placeholder="+216 …" autoComplete="tel" {...bind('phone')} />
            <Field id="m" label="Adresse e-mail" type="email" autoComplete="email" {...bind('email')} />
            <Field id="w" label="Mot de passe (8 caractères minimum)" type="password" autoComplete="new-password" {...bind('password')} />
            {isBen && (
              <div><label htmlFor="l" className="text-sm text-ivory/70">Langue des SMS</label>
                <select id="l" {...bind('lang')} className={field}><option value="fr">Français</option><option value="ar">العربية</option></select></div>
            )}
          </div>
        </Card>

        <Card title={isBen ? 'Où habitez-vous ?' : 'Où se trouve le commerce ?'} icon={MapPin}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="c" className="text-sm text-ivory/70">Ville</label>
              <select id="c" {...bind('city')} className={field}>{CITIES.map((c) => <option key={c.name}>{c.name}</option>)}</select></div>
            <Field id="z" label={isBen ? 'Adresse ou quartier' : 'Adresse du commerce'} autoComplete="street-address" {...bind('address')} />
          </div>
          <button type="button" onClick={locate} className="mt-4 flex items-center gap-2 rounded-full border border-ivory/30 px-4 py-2 text-sm hover:bg-ivory/10">
            <LocateFixed size={16} />Utiliser ma position exacte
          </button>
          <p className="mt-2 text-xs text-ivory/60" aria-live="polite">
            {gpsMsg || (isBen
              ? 'Votre position sert uniquement à vous prévenir des offres proches. Sans position exacte, le centre de la ville est utilisé.'
              : 'La position permet de prévenir les bénéficiaires proches de vos dons.')}
          </p>
        </Card>

        {isBen && (
          <>
            <Card title="Justificatif" icon={ShieldCheck}>
              <label htmlFor="pt" className="text-sm text-ivory/70">Type de document</label>
              <select id="pt" {...bind('proof')} className={field}>{proofTypes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              <label htmlFor="file" className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-ivory/25 p-5 hover:border-sun">
                <Upload size={22} className="text-sun" />
                <span className="text-sm">{file ? file.name : 'Choisir le scan (JPG, PNG ou PDF, 5 Mo maximum)'}</span>
              </label>
              <input id="file" type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} className="sr-only" />
              <p className="mt-3 text-xs text-ivory/60">Votre document n'est visible que par l'administrateur, qui vérifie votre situation avant d'activer le compte.</p>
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
        <button disabled={busy} className="rounded-full bg-sun px-8 py-3.5 font-bold text-forest disabled:opacity-60">{busy ? 'Envoi…' : 'Envoyer ma demande'}</button>
        <p className="text-sm text-ivory/70">Déjà un compte ? <Link to="/connexion" className="text-sun underline">Se connecter</Link></p>
      </form>
    </main>
  )
}
