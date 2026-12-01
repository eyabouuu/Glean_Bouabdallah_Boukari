import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Upload, CheckCircle2, MessageSquare, PackageOpen } from 'lucide-react'
import RestaurantLayout from '../../components/RestaurantLayout'
import Card from '../../components/Card'
import StatusBadge from '../../components/StatusBadge'
import ApiState from '../../components/ApiState'
import { useApi } from '../../hooks/useApi'
import { apiPost, apiPatch } from '../../api/client'
import { ALLERGENS, TAGS } from '../../lib/offers'

const field = 'w-full rounded-xl border border-ivory/20 bg-forest px-4 py-3 outline-none focus:border-sun'
const pad = (n) => String(n).padStart(2, '0')
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const localTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

// Créneau par défaut : dans 15 minutes (arrondi au quart d'heure), pendant 1 heure
function defaultSlot() {
  const start = new Date(Math.ceil((Date.now() + 15 * 60000) / 900000) * 900000)
  const end = new Date(start.getTime() + 3600000)
  return { date: localDate(start), start: localTime(start), end: localTime(end) }
}

function blank() {
  return { title: '', description: '', category: 'Plats chauds', portions: 5, ...defaultSlot() }
}

function Chips({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o)
        return (
          <button key={o} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
            className={`rounded-full px-3 py-1.5 text-sm ${on ? 'bg-sun font-bold text-forest' : 'border border-ivory/25 hover:bg-ivory/10'}`}>{o}</button>
        )
      })}
    </div>
  )
}

export default function PublishOffer() {
  const [f, setF] = useState(blank)
  const [allergens, setAllergens] = useState([])
  const [tags, setTags] = useState([])
  const [photo, setPhoto] = useState(null)
  const [errors, setErrors] = useState([])
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)
  const { data: categories } = useApi('/api/offers/categories')
  const mine = useApi('/api/restaurant/offers')
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    const start = new Date(`${f.date}T${f.start}`)
    const end = new Date(`${f.date}T${f.end}`)
    if (end <= start) end.setDate(end.getDate() + 1)   // créneau qui passe minuit
    const errs = []
    if (f.title.trim().length < 3) errs.push('Donnez un titre (3 caractères minimum).')
    if (!(f.portions >= 1 && f.portions <= 500)) errs.push('Nombre de portions entre 1 et 500.')
    if (isNaN(start) || isNaN(end)) errs.push('Indiquez la date et les heures du créneau.')
    else if (end <= new Date()) errs.push('Le créneau de retrait est déjà passé.')
    if (photo && photo.size > 5 * 1024 * 1024) errs.push('La photo dépasse 5 Mo.')
    setErrors(errs)
    if (errs.length) return

    const form = new FormData()
    form.append('title', f.title.trim())
    form.append('description', f.description.trim())
    form.append('category', f.category)
    form.append('portions', String(f.portions))
    form.append('pickupStart', start.toISOString())
    form.append('pickupEnd', end.toISOString())
    form.append('allergens', JSON.stringify(allergens))
    form.append('tags', JSON.stringify(tags))
    if (photo) form.append('photo', photo)

    setBusy(true)
    try {
      const r = await apiPost('/api/restaurant/offers', form)
      setDone(r)
      setF(blank())
      setAllergens([])
      setTags([])
      setPhoto(null)
      mine.reload()
    } catch (err) {
      setErrors([err.message])
    } finally {
      setBusy(false)
    }
  }

  const withdraw = async (o) => {
    if (!window.confirm(`Retirer « ${o.title} » ? Les réservations en cours seront annulées et les bénéficiaires prévenus par SMS.`)) return
    try {
      await apiPatch(`/api/restaurant/offers/${o.id}/withdraw`)
      mine.reload()
    } catch (err) {
      window.alert(err.message)
    }
  }

  return (
    <RestaurantLayout>
      <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Publier un don</h1>
      <p className="mt-2 text-ivory/70">Dès la publication, les bénéficiaires proches reçoivent un SMS. Premier qui répond OUI, premier servi.</p>

      {done && (
        <div role="status" className="mt-6 flex items-start gap-3 rounded-2xl border border-glean/60 p-4">
          <CheckCircle2 size={22} className="shrink-0 text-glean" />
          <div>
            <p className="font-bold">« {done.offer.title} » est en ligne. +5 points.</p>
            <p className="flex items-center gap-2 text-sm text-ivory/70"><MessageSquare size={14} />{done.notified} bénéficiaire(s) proche(s) prévenu(s) par SMS.</p>
            <Link to={`/offres/${done.offer.id}`} className="text-sm text-sun underline">Voir l'offre</Link>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <Card title="Le repas">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label htmlFor="t" className="text-sm text-ivory/70">Titre</label>
              <input id="t" value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="Pizzas margherita et 4 fromages" maxLength={120} className={field} /></div>
            <div className="sm:col-span-2"><label htmlFor="d" className="text-sm text-ivory/70">Description (facultatif)</label>
              <textarea id="d" rows={2} value={f.description} onChange={(e) => set('description', e.target.value)} placeholder="Cuites ce soir, encore chaudes à la fermeture." className={field} /></div>
            <div><label htmlFor="c" className="text-sm text-ivory/70">Catégorie</label>
              <select id="c" value={f.category} onChange={(e) => set('category', e.target.value)} className={field}>
                {(categories || ['Plats chauds']).filter((c) => c !== 'Tous').map((c) => <option key={c}>{c}</option>)}
              </select></div>
            <div><label htmlFor="q" className="text-sm text-ivory/70">Nombre de portions</label>
              <input id="q" type="number" min={1} max={500} value={f.portions} onChange={(e) => set('portions', Number(e.target.value))} className={field} /></div>
          </div>
        </Card>

        <Card title="Créneau de retrait">
          <div className="grid gap-4 sm:grid-cols-3">
            <div><label htmlFor="dd" className="text-sm text-ivory/70">Date</label><input id="dd" type="date" value={f.date} onChange={(e) => set('date', e.target.value)} className={field} /></div>
            <div><label htmlFor="s" className="text-sm text-ivory/70">De</label><input id="s" type="time" value={f.start} onChange={(e) => set('start', e.target.value)} className={field} /></div>
            <div><label htmlFor="e" className="text-sm text-ivory/70">À</label><input id="e" type="time" value={f.end} onChange={(e) => set('end', e.target.value)} className={field} /></div>
          </div>
        </Card>

        <Card title="Allergènes et étiquettes">
          <p className="mb-2 text-sm text-ivory/70">Allergènes présents</p>
          <Chips label="Allergènes" options={ALLERGENS} value={allergens} onChange={setAllergens} />
          <p className="mb-2 mt-4 text-sm text-ivory/70">Étiquettes (aident le chatbot à trouver votre offre)</p>
          <Chips label="Étiquettes" options={TAGS} value={tags} onChange={setTags} />
        </Card>

        <Card title="Photo (facultatif)">
          <label htmlFor="ph" className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-ivory/25 p-5 hover:border-sun">
            <Upload size={22} className="text-sun" />
            <span className="text-sm">{photo ? photo.name : 'Choisir une photo (JPG, PNG ou WEBP, 5 Mo maximum)'}</span>
          </label>
          <input id="ph" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] || null)} className="sr-only" />
        </Card>

        {errors.length > 0 && (
          <ul role="alert" className="list-disc space-y-1 rounded-2xl border border-sun/60 p-4 pl-8 text-sm text-sun">{errors.map((er) => <li key={er}>{er}</li>)}</ul>
        )}
        <button disabled={busy} className="rounded-full bg-sun px-8 py-3.5 font-bold text-forest disabled:opacity-60">{busy ? 'Publication…' : 'Publier le don'}</button>
      </form>

      <Card title="Mes dons" icon={PackageOpen} className="mt-8">
        <ApiState loading={mine.loading} error={mine.error}>
          {mine.data?.length ? (
            <ul className="divide-y divide-ivory/10">
              {mine.data.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <Link to={`/offres/${o.id}`} className="font-medium hover:underline">{o.title}</Link>
                    <p className="text-sm text-ivory/60">{o.qty}/{o.total} restants · retrait {o.slot}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={o.statusLabel} />
                    {['ouverte', 'ecoulee'].includes(o.status) && (
                      <button onClick={() => withdraw(o)} className="rounded-full border border-ivory/30 px-3 py-1 text-xs hover:bg-ivory/10">Retirer</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-ivory/70">Aucun don publié pour l'instant.</p>}
        </ApiState>
      </Card>
    </RestaurantLayout>
  )
}
