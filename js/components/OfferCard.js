/* ===== Carte d'une offre ===== */
function offerCard(o, compact = false) {
  const pct = pctOf(o.qty, o.total)
  return `<a class="oc ${compact ? 'compact' : ''}" href="offre.html?id=${Number(o.id)}">${img(offerImage(o), o.title)}<div class="g"></div>
    <span class="t">${Number(o.qty) > 0 ? `${Number(o.qty)} repas restants` : 'En cours de proposition par SMS'}</span>
    <div class="b"><small class="muted">${esc(o.restaurant)}</small><h3>${esc(o.title)}</h3>
      <small>🕒 ${esc(o.slot)}${o.distance ? ` · 📍 ${esc(o.distance)}` : ''}</small>
      ${progress(pct)}</div></a>`
}
