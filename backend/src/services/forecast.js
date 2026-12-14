// PRÉVISION DU SURPLUS DE DEMAIN (en portions) pour un restaurant.
//
// Une offre publiée = de la nourriture produite en trop ce jour-là. On prévoit donc le total
// des portions publiées demain à partir de l'historique du restaurant (une "série temporelle").
//
// Deux méthodes, et on ne garde que celle qui se trompe le moins (mesuré, pas supposé) :
//   B. Lissage exponentiel + effet du jour de la semaine (statistique, marche avec peu de données)
//   C. Régression ridge (machine learning), entraînée sur TOUS les restaurants ensemble ;
//      elle n'est activée que s'il y a assez de données ET qu'elle bat la méthode B.
// Chaque méthode est comparée à une méthode naïve : "demain = le même jour la semaine dernière".
import pool from '../db.js'

export const MIN_DAYS = 14          // en dessous de 2 semaines d'historique : pas de prévision
export const ML_MIN_DAYS = 56       // le ML n'est envisagé qu'après 8 semaines d'historique
export const ML_MIN_SAMPLES = 300   // ... et avec assez d'exemples d'entraînement (tous restaurants)
const ALPHA = 0.4                   // poids de la semaine la plus récente dans le lissage
const SHRINK = 0.25                 // léger rappel vers la moyenne des 7 derniers jours (prudence)
const RIDGE = 1                     // pénalité de la régression (évite le sur-apprentissage)
const Z80 = 1.28                    // fourchette à 80 %
const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0)
const round1 = (x) => Math.round(x * 10) / 10
// L'historique s'arrête HIER (aujourd'hui n'est pas fini) : demain est donc 2 jours après le dernier jour connu
export const HORIZON = 2
const addDays = (dow, n) => ((dow - 1 + n) % 7) + 1   // jour ISO : 1 = lundi … 7 = dimanche

// ---------- Méthode B : lissage exponentiel par jour de la semaine ----------
// Un restaurant n'a pas les mêmes restes le vendredi que le mardi : pour prévoir un vendredi,
// on regarde les vendredis passés.
// 1. Lissage exponentiel de ces jours : niveau = 0,4 × dernier vendredi + 0,6 × niveau précédent
//    (les semaines récentes comptent plus, une semaine bizarre ne fait pas tout basculer)
// 2. Léger rappel vers la moyenne des 7 derniers jours (poids 0,25 contre 1 par semaine d'historique)
// Paramètres choisis en comparant plusieurs réglages à la méthode naïve sur des séries bruitées.
export function smoothForecast(values, dows, targetDow) {
  const recent = mean(values.slice(-7))
  const same = values.filter((_, i) => dows[i] === targetDow)
  if (!same.length) return recent
  let level = same[0]
  for (const v of same.slice(1)) level = ALPHA * v + (1 - ALPHA) * level
  return Math.max(0, (same.length * level + SHRINK * recent) / (same.length + SHRINK))
}

// Méthode naïve de référence : le même jour de la semaine dernière (7 jours avant le jour visé)
export function naiveForecast(values) {
  const i = values.length + HORIZON - 1 - 7
  return i >= 0 ? values[i] : values[values.length - 1] ?? 0
}

// "Rejoue le passé" : pour chaque jour t, on prévoit avec ce qu'on savait 2 jours avant (comme en vrai),
// puis on compare à ce qui s'est vraiment passé. Renvoie l'erreur moyenne (MAE) et la RMSE.
export function backtest(values, dows, predict, start = 7 + HORIZON - 1) {
  const errors = []
  for (let t = start; t < values.length; t++) {
    const known = t - HORIZON + 1
    errors.push(predict(values.slice(0, known), dows.slice(0, known), dows[t]) - values[t])
  }
  return {
    n: errors.length,
    mae: round1(mean(errors.map(Math.abs))),
    rmse: Math.sqrt(mean(errors.map((e) => e * e))),
  }
}

// ---------- Méthode C : régression ridge (ML) ----------
// Variables : jour de la semaine visé (6 colonnes 0/1), surplus du dernier jour connu, d'une semaine
// avant celui-ci, et moyenne des 7 derniers jours connus. Une ligne par (restaurant, jour).
export function features(values, dows, targetDow) {
  const n = values.length
  const row = [1]
  for (let d = 2; d <= 7; d++) row.push(targetDow === d ? 1 : 0)
  row.push(values[n - 1], values[n - 7], mean(values.slice(-7)))
  return row
}

// Résout (XᵀX + λI) w = Xᵀy par élimination de Gauss (10 inconnues : rapide)
export function fitRidge(X, y, lambda = RIDGE) {
  const k = X[0].length
  const A = Array.from({ length: k }, (_, i) => Array.from({ length: k + 1 }, (_, j) => {
    if (j === k) return X.reduce((s, row, r) => s + row[i] * y[r], 0)
    return X.reduce((s, row) => s + row[i] * row[j], 0) + (i === j && i > 0 ? lambda : 0)
  }))
  for (let c = 0; c < k; c++) {
    let p = c
    for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]
    if (Math.abs(A[c][c]) < 1e-12) continue
    for (let r = 0; r < k; r++) {
      if (r === c) continue
      const f = A[r][c] / A[c][c]
      for (let j = c; j <= k; j++) A[r][j] -= f * A[c][j]
    }
  }
  return A.map((row, i) => (Math.abs(row[i]) < 1e-12 ? 0 : row[k] / row[i]))
}
const predictRidge = (w, x) => Math.max(0, x.reduce((s, v, i) => s + v * w[i], 0))

// Entraîne et évalue le ML sur toutes les séries : les 80 % de jours les plus anciens servent
// à apprendre, les 20 % les plus récents à mesurer. Sur ces mêmes jours, on mesure aussi la méthode B.
export function evaluateMl(seriesList) {
  const samples = []
  for (const s of seriesList) {
    for (let t = 7 + HORIZON - 1; t < s.values.length; t++) {
      const k = t - HORIZON + 1          // jours connus au moment de prévoir le jour t
      samples.push({ date: s.dates[t], x: features(s.values.slice(0, k), s.dows.slice(0, k), s.dows[t]), y: s.values[t],
        b: smoothForecast(s.values.slice(0, k), s.dows.slice(0, k), s.dows[t]) })
    }
  }
  if (samples.length < ML_MIN_SAMPLES) {
    return { active: false, samples: samples.length, reason: `pas assez de données (${samples.length} exemples sur ${ML_MIN_SAMPLES})` }
  }
  const dates = [...new Set(samples.map((s) => s.date))].sort()
  const cutoff = dates[Math.floor(dates.length * 0.8)]
  const train = samples.filter((s) => s.date < cutoff)
  const test = samples.filter((s) => s.date >= cutoff)
  const w = fitRidge(train.map((s) => s.x), train.map((s) => s.y))
  const mlMae = round1(mean(test.map((s) => Math.abs(predictRidge(w, s.x) - s.y))))
  const bMae = round1(mean(test.map((s) => Math.abs(s.b - s.y))))
  const active = mlMae < bMae
  return {
    active, samples: samples.length, mlMae, bMae,
    weights: fitRidge(samples.map((s) => s.x), samples.map((s) => s.y)),   // modèle final : toutes les données
    reason: active ? `le ML se trompe moins (${mlMae} contre ${bMae} portions)` : `le ML ne fait pas mieux que le lissage (${mlMae} contre ${bMae} portions)`,
  }
}

// ---------- Prévision pour un restaurant (fonction pure, testable) ----------
export function forecastFromSeries(series, ml = null) {
  const days = series.values.length
  const target = addDays(series.lastDow, HORIZON)
  const base = { daysAvailable: days, daysNeeded: MIN_DAYS, tomorrow: DAY_NAMES[target - 1] }
  if (days < MIN_DAYS) return { ...base, ready: false }

  const { values, dows } = series
  const b = backtest(values, dows, smoothForecast)
  const naive = backtest(values, dows, (v) => naiveForecast(v))
  const useMl = ml?.active && days >= ML_MIN_DAYS
  const pred = useMl ? predictRidge(ml.weights, features(values, dows, target)) : smoothForecast(values, dows, target)
  const spread = Z80 * b.rmse
  return {
    ...base,
    ready: true,
    method: useMl ? 'ml' : 'lissage',
    value: Math.round(pred),
    low: Math.max(0, Math.floor(pred - spread)),
    high: Math.ceil(pred + spread),
    mae: useMl ? ml.mlMae : b.mae,
    naiveMae: naive.mae,
  }
}

// ---------- Lecture des données ----------
// Une série par restaurant : portions publiées chaque jour, du jour de sa 1re offre jusqu'à HIER
// (aujourd'hui n'est pas fini : il fausserait la prévision). Les offres retirées (erreurs) ne comptent pas.
export async function loadSeries(restaurantId = null) {
  const { rows } = await pool.query(
    `SELECT restaurant_id AS id, to_char((created_at AT TIME ZONE 'Africa/Tunis')::date, 'YYYY-MM-DD') AS d,
            SUM(portions_total)::int AS v
       FROM offers
      WHERE status <> 'retiree' AND ($1::int IS NULL OR restaurant_id = $1)
      GROUP BY 1, 2`,
    [restaurantId]
  )
  const { rows: [{ today }] } = await pool.query(`SELECT to_char((NOW() AT TIME ZONE 'Africa/Tunis')::date, 'YYYY-MM-DD') AS today`)
  const byResto = new Map()
  for (const r of rows) {
    if (!byResto.has(r.id)) byResto.set(r.id, new Map())
    byResto.get(r.id).set(r.d, r.v)
  }
  const end = Date.parse(today) - 86_400_000                // hier
  const yesterdayDow = new Date(end).getUTCDay() || 7
  const out = new Map()
  for (const [id, perDay] of byResto) {
    const start = Date.parse([...perDay.keys()].sort()[0])
    const series = { id, dates: [], values: [], dows: [], lastDow: yesterdayDow }
    for (let t = start; t <= end; t += 86_400_000) {
      const d = new Date(t).toISOString().slice(0, 10)
      series.dates.push(d)
      series.values.push(perDay.get(d) ?? 0)
      series.dows.push(new Date(t).getUTCDay() || 7)
    }
    out.set(id, series)
  }
  return { series: out, yesterdayDow }
}

// Le plat le plus souvent en trop (60 derniers jours)
export async function topSurplusDish(restaurantId) {
  const { rows } = await pool.query(
    `SELECT MIN(title) AS title, SUM(portions_total)::int AS portions, COUNT(*)::int AS offers
       FROM offers
      WHERE restaurant_id = $1 AND status <> 'retiree' AND created_at > NOW() - interval '60 days'
      GROUP BY lower(trim(title))
      ORDER BY portions DESC, offers DESC LIMIT 1`,
    [restaurantId]
  )
  return rows[0] ?? null
}

// Prévision complète d'un restaurant (pour son tableau de bord)
export async function forecastFor(restaurantId) {
  const { series, yesterdayDow } = await loadSeries()
  const ml = evaluateMl([...series.values()])
  const mine = series.get(restaurantId) ?? { values: [], dows: [], dates: [], lastDow: yesterdayDow }
  return { ...forecastFromSeries(mine, ml), topDish: await topSurplusDish(restaurantId) }
}

// Vue d'ensemble pour l'admin : la méthode, son erreur, et l'état du ML
export async function forecastOverview() {
  const { series } = await loadSeries()
  const ml = evaluateMl([...series.values()])
  const { rows } = await pool.query('SELECT user_id AS id, name FROM restaurants ORDER BY name')
  const restaurants = rows.map((r) => {
    const s = series.get(r.id)
    const f = s ? forecastFromSeries(s, ml) : { ready: false, daysAvailable: 0 }
    return { name: r.name, ...f }
  })
  const { weights, ...mlInfo } = ml
  return { minDays: MIN_DAYS, mlMinDays: ML_MIN_DAYS, mlMinSamples: ML_MIN_SAMPLES, ml: mlInfo, restaurants }
}
