import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, Navigation, ArrowRight, Wifi } from 'lucide-react'
// Les photos du mock servent uniquement de décor pour l'animation d'accueil
import { IMG, offers } from '../data/mockData'
import { useApi } from '../hooks/useApi'
import { offerImage } from '../lib/offers'
import { useSectionProgress, clamp, ease } from '../hooks/useScroll'

/* ---------- petits composants ---------- */

// Titre dont chaque mot monte au chargement
function Words({ text }) {
  return text.split(' ').map((w, i) => (
    <span key={i} className="word-mask mr-[0.25em]">
      <span className="word-in" style={{ animationDelay: `${0.2 + i * 0.09}s` }}>{w}</span>
    </span>
  ))
}

// Texte dont les mots s'allument selon la progression du scroll
function ScrollWords({ text, progress, className = '' }) {
  const words = text.split(' ')
  return (
    <p className={className}>
      {words.map((w, i) => (
        <span key={i} style={{ opacity: clamp(progress * words.length * 1.15 - i) }}>{w} </span>
      ))}
    </p>
  )
}

// Compteur qui monte quand il devient visible
function Counter({ to, suffix = '', dur = 1800 }) {
  const ref = useRef(null)
  const [v, setV] = useState(0)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const tick = (t) => {
        const k = clamp((t - t0) / dur)
        setV(Math.round(to * ease(k)))
        if (k < 1) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }, { threshold: 0.5 })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [to, dur])
  return <span ref={ref}>{v.toLocaleString('fr-FR')}{suffix}</span>
}

// Le bouton se rapproche légèrement de la souris
function Magnetic({ children }) {
  const ref = useRef(null)
  const move = (e) => {
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left - r.width / 2) * 0.3
    const y = (e.clientY - r.top - r.height / 2) * 0.4
    ref.current.style.transform = `translate(${x}px, ${y}px)`
  }
  const leave = () => { ref.current.style.transform = '' }
  return (
    <div onMouseMove={move} onMouseLeave={leave} className="inline-block p-8">
      <div ref={ref} style={{ transition: 'transform .25s ease-out' }}>{children}</div>
    </div>
  )
}

/* ---------- 1. HERO ---------- */

const plates = [
  { img: offers[0].img, cls: 'left-[4%] top-[18%] w-28 sm:w-44 lg:w-56', d: 1.2 },
  { img: offers[1].img, cls: 'right-[5%] top-[14%] w-24 sm:w-36 lg:w-48', d: 0.8 },
  { img: offers[4].img, cls: 'left-[8%] bottom-[10%] w-24 sm:w-40 lg:w-52', d: 1.5 },
  { img: offers[2].img, cls: 'right-[7%] bottom-[14%] w-28 sm:w-44 lg:w-56', d: 1 },
]

function Hero() {
  const ref = useRef(null)
  const stage = useRef(null)
  const p = useSectionProgress(ref)
  const e = ease(clamp(p / 0.7))
  const out = clamp(1 - p * 3)
  const inn = clamp((p - 0.72) / 0.2)

  // la souris déplace les assiettes et la lueur verte
  useEffect(() => {
    const mv = (ev) => {
      stage.current?.style.setProperty('--mx', (ev.clientX / window.innerWidth - 0.5).toFixed(3))
      stage.current?.style.setProperty('--my', (ev.clientY / window.innerHeight - 0.5).toFixed(3))
    }
    window.addEventListener('mousemove', mv)
    return () => window.removeEventListener('mousemove', mv)
  }, [])

  return (
    <section ref={ref} className="relative h-[300vh]">
      <div ref={stage} className="sticky top-0 h-screen overflow-hidden">
        <div className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(600px circle at calc(50% + var(--mx,0) * 300px) calc(50% + var(--my,0) * 200px), rgba(6,193,103,.25), transparent 60%)' }} />

        {/* photo qui s'ouvre */}
        <div className="absolute inset-0 bg-moss"
          style={{ clipPath: `inset(${16 * (1 - e)}% ${30 * (1 - e)}% ${12 * (1 - e)}% ${30 * (1 - e)}% round ${400 * (1 - e)}px)` }}>
          <img src={IMG.hero} alt="Table de plats préparés" className="h-full w-full object-cover"
            style={{ transform: `scale(${1.05 + p * 0.25})` }} onError={(ev) => (ev.currentTarget.style.opacity = 0)} />
          <div className="absolute inset-0 bg-forest" style={{ opacity: 0.15 + inn * 0.55 }} />
        </div>

        {/* assiettes flottantes */}
        {plates.map((pl, i) => (
          <img key={i} src={pl.img} alt="" aria-hidden="true"
            onError={(ev) => (ev.currentTarget.style.opacity = 0)}
            className={`absolute z-10 aspect-square rounded-full object-cover shadow-2xl ring-1 ring-ivory/20 ${pl.cls}`}
            style={{
              opacity: out,
              transform: `translate3d(calc(var(--mx,0) * ${pl.d * 60}px), calc(var(--my,0) * ${pl.d * 40}px + ${(-p * pl.d * 600).toFixed(1)}px), 0) rotate(${(p * pl.d * 50).toFixed(1)}deg)`,
            }} />
        ))}

        {/* titre */}
        <div className="absolute inset-x-0 top-[22%] z-20 px-6 text-center"
          style={{ opacity: out, transform: `translateY(${p * -90}px)`, pointerEvents: out < 0.2 ? 'none' : 'auto' }}>
          <h1 className="mx-auto max-w-5xl font-display text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-7xl lg:text-8xl"
            style={{ textShadow: '0 2px 30px rgba(0,0,0,.45)' }}>
            <Words text="Les restes d'aujourd'hui sont le repas de quelqu'un." />
          </h1>
        </div>

        {/* recherche */}
        <div className="absolute inset-x-0 bottom-[9%] z-20 flex flex-col items-center gap-3 px-6"
          style={{ opacity: out, pointerEvents: out < 0.2 ? 'none' : 'auto' }}>
          <div className="flex w-full max-w-2xl items-center gap-3">
            <div className="flex flex-1 items-center gap-3 rounded-full bg-ivory px-5 py-4 text-forest">
              <MapPin size={20} />
              <input type="text" aria-label="Votre adresse" placeholder="Saisissez votre adresse pour trouver les offres" className="w-full bg-transparent outline-none placeholder:text-forest/60" />
              <button className="hidden shrink-0 items-center gap-2 rounded-full bg-forest/10 px-4 py-2 text-sm font-medium sm:flex"><Navigation size={16} />Localisation actuelle</button>
            </div>
            <Link to="/offres" aria-label="Voir les offres" className="rounded-full bg-forest p-4 text-ivory ring-1 ring-ivory/30"><ArrowRight size={20} /></Link>
          </div>
          <p className="text-sm text-ivory/80">Don 100 % gratuit pour les personnes en difficulté.</p>
          <div className="hint mt-2 h-8 w-px bg-ivory" aria-hidden="true" />
        </div>

        {/* phrase finale : les mots s'allument */}
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-8 px-6 text-center"
          style={{ pointerEvents: inn < 0.5 ? 'none' : 'auto' }}>
          <ScrollWords progress={inn} className="max-w-4xl font-display text-4xl font-semibold leading-tight sm:text-6xl"
            text="Chaque soir, des repas encore bons finissent à la poubelle. Ce soir, ils changent de main." />
          <Link to="/offres" className="rounded-full bg-sun px-7 py-3 font-bold text-forest" style={{ opacity: clamp((inn - 0.8) * 5) }}>Voir les offres du jour</Link>
        </div>
      </div>
    </section>
  )
}

/* ---------- 2. SMS : le téléphone raconte le fonctionnement ---------- */

const sms = [
  { t: 0.12, from: 'glean', text: 'Glean : 4 pizzas gratuites chez Pizzeria Napoli (0,6 km). Retrait 21h30-22h30. Répondez OUI pour réserver.' },
  { t: 0.4, from: 'me', text: 'OUI' },
  { t: 0.62, from: 'glean', text: 'Réservé ! Code de retrait : GL-4829. Présentez-le avant 22h30.' },
]
const captions = [
  ['Une offre est publiée', 'Les bénéficiaires les plus proches reçoivent un SMS, un par repas disponible.'],
  ['Vous répondez OUI', 'Pas de compte, pas de smartphone, pas d\'internet : un téléphone basique suffit.'],
  ['Votre code arrive', 'Sans réponse en 30 minutes, le repas passe au bénéficiaire suivant.'],
]

function SmsSection() {
  const ref = useRef(null)
  const q = useSectionProgress(ref)
  const active = q < 0.3 ? 0 : q < 0.55 ? 1 : 2
  const tilt = -18 * (1 - ease(clamp(q / 0.2)))

  return (
    <section ref={ref} className="relative h-[300vh] bg-moss">
      <div className="sticky top-0 mx-auto grid h-screen max-w-6xl items-center gap-10 px-6 md:grid-cols-2">
        <div>
          <p className="mb-4 flex items-center gap-2 text-ivory/60"><Wifi size={18} className="opacity-40" />Même sans internet</p>
          <h2 className="font-display text-5xl font-extrabold leading-tight sm:text-7xl">Un SMS suffit.</h2>
          <ul className="mt-10 space-y-5">
            {captions.map(([t, d], i) => (
              <li key={t} className="transition-opacity duration-500" style={{ opacity: active === i ? 1 : 0.25 }}>
                <p className="font-display text-2xl font-semibold">{t}</p>
                <p className="max-w-md text-ivory/70">{d}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex justify-center" style={{ perspective: '1200px' }}>
          <div className="relative h-[540px] w-[270px] rounded-[2.5rem] border-[8px] border-ivory/25 bg-forest p-4 shadow-2xl"
            style={{ transform: `rotateY(${tilt}deg) rotateZ(${(1 - clamp(q / 0.2)) * 4}deg)` }}>
            <div className="mx-auto mb-4 h-1.5 w-16 rounded-full bg-ivory/20" />
            <div className="space-y-3">
              {sms.map((m, i) => {
                const vis = clamp((q - m.t) / 0.06)
                const typing = m.from === 'glean' && q > m.t - 0.09 && q < m.t
                return (
                  <div key={i}>
                    {typing && (
                      <div className="w-fit rounded-2xl bg-moss px-4 py-3">
                        {[0, 1, 2].map((d) => <span key={d} className="dot mx-0.5 inline-block h-2 w-2 rounded-full bg-ivory" style={{ animationDelay: `${d * 0.2}s` }} />)}
                      </div>
                    )}
                    <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm ${m.from === 'me' ? 'ml-auto bg-glean font-bold text-forest' : 'bg-moss'}`}
                      style={{ opacity: vis, transform: `translateY(${(1 - vis) * 18}px) scale(${0.95 + vis * 0.05})`, display: vis === 0 ? 'none' : 'block' }}>
                      {m.text}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- 3. GALERIE HORIZONTALE ---------- */

function Gallery() {
  const ref = useRef(null)
  const track = useRef(null)
  const p = useSectionProgress(ref)
  const [max, setMax] = useState(0)
  // Les vraies offres du moment (les 6 plus proches)
  const { data } = useApi('/api/offers')
  const live = (data || []).slice(0, 6)
  useEffect(() => {
    const m = () => setMax(Math.max(0, track.current.scrollWidth - window.innerWidth))
    m()
    window.addEventListener('resize', m)
    return () => window.removeEventListener('resize', m)
  }, [live.length])

  return (
    <section ref={ref} className="relative h-[350vh]">
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
        <h2 className="px-6 font-display text-4xl font-extrabold sm:px-10 sm:text-6xl">Ce soir, près de chez vous</h2>
        <div ref={track} className="mt-8 flex w-max gap-6 px-6 sm:px-10" style={{ transform: `translate3d(${-p * max}px, 0, 0)` }}>
          {live.length === 0 && (
            <Link to="/offres" className="relative flex h-[52vh] w-[72vw] shrink-0 flex-col justify-end overflow-hidden rounded-[2rem] bg-moss p-8 sm:w-[30vw]">
              <p className="font-display text-3xl font-semibold leading-snug">Les dons du soir apparaissent ici</p>
              <p className="mt-2 text-ivory/70">Les restaurants publient leurs invendus en fin de journée.</p>
              <span className="mt-4 flex items-center gap-2 text-sun">Voir les offres <ArrowRight size={16} /></span>
            </Link>
          )}
          {live.map((o) => (
            <Link key={o.id} to={`/offres/${o.id}`} className="group relative block h-[52vh] w-[72vw] shrink-0 overflow-hidden rounded-[2rem] bg-moss sm:w-[30vw]">
              <img src={offerImage(o)} alt={o.title} loading="lazy" onError={(ev) => (ev.currentTarget.style.opacity = 0)}
                className="h-full w-full object-cover transition-transform duration-1000 group-hover:scale-110" />
              <div className="absolute inset-0 bg-gradient-to-t from-forest via-transparent to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <p className="text-sm text-ivory/70">{o.restaurant}</p>
                <p className="font-display text-2xl font-semibold leading-snug">{o.title}</p>
                <p className="mt-2 text-sm text-sun">{o.qty} repas gratuits</p>
              </div>
            </Link>
          ))}
        </div>
        <div className="mx-6 mt-8 h-px bg-ivory/20 sm:mx-10"><div className="h-full bg-sun" style={{ width: `${p * 100}%` }} /></div>
      </div>
    </section>
  )
}

/* ---------- 4. CHIFFRES + BANDEAUX ---------- */

const foods = ['Pain frais', 'Pizzas', 'Couscous', 'Salades', 'Croissants', 'Brochettes', 'Soupe du jour', 'Pâtes', 'Pâtisseries', 'Légumes rôtis']

function MarqueeRow({ reverse = false, outline = false }) {
  const items = [...foods, ...foods]
  return (
    <div className="overflow-hidden py-2" aria-hidden="true">
      <div className={`marquee ${reverse ? 'rev' : ''}`}>
        {items.map((w, i) => (
          <span key={i} className="flex items-center">
            <span className="px-6 font-display text-5xl font-extrabold sm:text-7xl"
              style={outline ? { color: 'transparent', WebkitTextStroke: '1px #f5efe3' } : undefined}>{w}</span>
            <span className="text-3xl text-glean">●</span>
          </span>
        ))}
      </div>
    </div>
  )
}

function Impact() {
  return (
    <section className="py-28">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 sm:grid-cols-3">
        {[[1240, '', 'repas donnés ce mois-ci'], [860, '', 'personnes aidées'], [620, ' kg', 'de nourriture sauvés']].map(([n, s, l]) => (
          <div key={l}>
            <p className="font-display text-6xl font-extrabold text-sun sm:text-8xl"><Counter to={n} suffix={s} /></p>
            <p className="mt-2 text-lg text-ivory/70">{l}</p>
          </div>
        ))}
      </div>
      <div className="mt-24 space-y-2">
        <MarqueeRow />
        <MarqueeRow reverse outline />
      </div>
    </section>
  )
}

/* ---------- 5. APPEL FINAL ---------- */

function Final() {
  return (
    <section className="bg-ivory px-6 py-24 text-center text-forest">
      <h2 className="mx-auto max-w-4xl font-display text-5xl font-extrabold leading-tight sm:text-7xl">Un restaurant, une boulangerie, une pâtisserie ?</h2>
      <p className="mx-auto mt-4 max-w-xl text-lg text-forest/70">Publiez vos invendus en une phrase. Gagnez des points, des niveaux et un certificat anti-gaspillage.</p>
      <Magnetic>
        <Link to="/inscription" className="inline-block rounded-full bg-forest px-9 py-5 text-lg font-bold text-ivory">Devenir restaurant partenaire</Link>
      </Magnetic>
    </section>
  )
}

export default function Home() {
  return (
    <main>
      <Hero />
      <Wipe />
      <SmsSection />
      <Radar />
      <Gallery />
      <Impact />
      <Final />
    </main>
  )
}
/* ---------- AVANT / APRÈS : la photo se colore au scroll ---------- */

function Wipe() {
  const ref = useRef(null)
  const p = useSectionProgress(ref)
  const w = ease(clamp(p / 0.85)) * 100

  return (
    <section ref={ref} className="relative h-[250vh]">
      <div className="sticky top-0 h-screen overflow-hidden bg-forest">
        {/* couche grise : ce qui est jeté */}
        <img src={IMG.pizza} alt="" aria-hidden="true" onError={(ev) => (ev.currentTarget.style.opacity = 0)}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ filter: 'grayscale(1) brightness(.45) contrast(1.1)' }} />
        <p className="absolute bottom-[12%] right-[6%] font-display text-7xl font-extrabold text-ivory/70 sm:text-9xl">Jeté.</p>

        {/* couche couleur : ce qui est partagé */}
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - w}% 0 0)` }}>
          <img src={IMG.pizza} alt="Pizzas prêtes à être données" onError={(ev) => (ev.currentTarget.style.opacity = 0)}
            className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-forest/70 via-transparent to-transparent" />
          <p className="absolute bottom-[12%] left-[6%] font-display text-7xl font-extrabold text-ivory sm:text-9xl">Partagé.</p>
        </div>

        {/* ligne de séparation */}
        <div className="absolute inset-y-0 w-px bg-ivory" style={{ left: `${w}%`, opacity: w < 99 ? 1 : 0 }} />

        <div className="absolute inset-x-0 top-[16%] z-10 px-6 text-center" style={{ textShadow: '0 2px 24px rgba(0,0,0,.6)' }}>
          <p className="mx-auto max-w-3xl font-display text-3xl font-semibold leading-tight sm:text-5xl">
            Environ un tiers de la nourriture produite dans le monde est gaspillée.
          </p>
          <p className="mt-3 text-ivory/80">Chez Glean, on change la fin de l'histoire.</p>
        </div>
      </div>
    </section>
  )
}

/* ---------- RADAR : Q repas = Q SMS aux plus proches ---------- */

// angle (degrés) et distance au restaurant, classés du plus proche au plus loin
const people = [
  { a: 20, d: 90 }, { a: 110, d: 120 }, { a: 200, d: 150 }, { a: 290, d: 170 },
  { a: 60, d: 210 }, { a: 160, d: 230 }, { a: 250, d: 250 }, { a: 340, d: 265 },
  { a: 30, d: 280 }, { a: 130, d: 285 }, { a: 230, d: 290 }, { a: 320, d: 295 },
]
const pos = (p) => ({
  x: 300 + p.d * Math.cos((p.a * Math.PI) / 180),
  y: 300 + p.d * Math.sin((p.a * Math.PI) / 180),
})
// moments (0 à 1) où chaque bénéficiaire reçoit le SMS, confirme (ok) ou ne répond pas (bad)
const plan = [
  { sent: 0.2, ok: 0.4 },
  { sent: 0.2, ok: 0.48 },
  { sent: 0.2, bad: 0.65 },
  { sent: 0.2, ok: 0.85 },
  { sent: 0.68, ok: 0.92 },
]
const colors = { idle: 'rgba(245,239,227,.35)', sent: '#f2a93b', ok: '#06c167', bad: '#8a8a8a' }
const radarSteps = [
  ['Le registre du restaurant', '12 bénéficiaires, classés par distance.'],
  ['4 repas, 4 SMS', 'Seuls les 4 plus proches sont prévenus.'],
  ['Les OUI arrivent', 'Chaque confirmation retire 1 repas au stock.'],
  ['30 minutes sans réponse', 'Le repas passe au suivant le plus proche.'],
]

function Radar() {
  const ref = useRef(null)
  const q = useSectionProgress(ref)
  const state = (i) => {
    const s = plan[i]
    if (!s) return 'idle'
    if (s.ok && q > s.ok) return 'ok'
    if (s.bad && q > s.bad) return 'bad'
    if (q > s.sent) return 'sent'
    return 'idle'
  }
  const stock = 4 - plan.filter((_, i) => state(i) === 'ok').length
  const active = q < 0.2 ? 0 : q < 0.4 ? 1 : q < 0.65 ? 2 : 3

  return (
    <section ref={ref} className="relative h-[400vh]">
      <div className="sticky top-0 mx-auto grid h-screen max-w-6xl items-center gap-6 px-6 md:grid-cols-2">
        <div>
          <h2 className="font-display text-5xl font-extrabold leading-tight sm:text-7xl">Les plus proches d'abord.</h2>
          <ul className="mt-8 space-y-4">
            {radarSteps.map(([t, d], i) => (
              <li key={t} className="transition-opacity duration-500" style={{ opacity: active === i ? 1 : 0.25 }}>
                <p className="font-display text-2xl font-semibold">{t}</p>
                <p className="max-w-md text-ivory/70">{d}</p>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex items-end gap-4">
            <p className="font-display text-8xl font-extrabold leading-none text-sun">{stock}</p>
            <p className="pb-2 text-lg text-ivory/70">{stock === 0 ? 'Offre fermée : tous les repas sont partis.' : 'repas restants'}</p>
          </div>
        </div>

        <svg viewBox="0 0 600 600" className="mx-auto w-full max-w-[560px]" role="img" aria-label="Schéma : le restaurant envoie des SMS aux bénéficiaires les plus proches">
          {[100, 200, 295].map((r) => <circle key={r} cx="300" cy="300" r={r} fill="none" stroke="rgba(245,239,227,.15)" />)}

          <g className="sweep">
            <path d="M300 300 L300 5 A295 295 0 0 1 505 88 Z" fill="rgba(6,193,103,.14)" />
          </g>

          {plan.map((s, i) => {
            const st = state(i)
            if (st === 'idle') return null
            const { x, y } = pos(people[i])
            return <line key={i} x1="300" y1="300" x2={x} y2={y} stroke={colors[st]} strokeOpacity={st === 'bad' ? 0.25 : 0.55} strokeDasharray="4 6" />
          })}

          {people.map((pe, i) => {
            const { x, y } = pos(pe)
            const st = state(i)
            return (
              <g key={i}>
                {st === 'sent' && (
                  <circle cx={x} cy={y} r="8" fill="none" stroke={colors.sent} strokeWidth="2">
                    <animate attributeName="r" from="8" to="26" dur="1.6s" repeatCount="indefinite" />
                    <animate attributeName="opacity" from="0.8" to="0" dur="1.6s" repeatCount="indefinite" />
                  </circle>
                )}
                <circle cx={x} cy={y} r={st === 'idle' ? 6 : 9} fill={colors[st]} style={{ transition: 'all .4s' }} />
                {st === 'ok' && <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0e1c15">✓</text>}
                {st === 'bad' && <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0e1c15">✕</text>}
              </g>
            )
          })}

          <circle cx="300" cy="300" r="16" fill="#f2a93b" />
          <circle cx="300" cy="300" r="26" fill="none" stroke="#f2a93b" strokeOpacity=".4" />
        </svg>
      </div>
    </section>
  )
}