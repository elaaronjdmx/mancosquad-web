import { renderAvatarHtml } from './avatars.js';
import { daysBetween, periodKda } from './ledger.js';
const esc = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const fmt = (n) => n.toLocaleString('es-MX');
const date = (d) =>
  /^\d{4}-\d\d-\d\d$/.test(d)
    ? new Date(d + 'T12:00:00Z').toLocaleDateString('es-MX', {
        day: 'numeric',
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      })
    : esc(d);
const link = (p) => '#jugador/' + encodeURIComponent(p.gamertag);
const face = (p) => renderAvatarHtml(p.gamertag, { size: 'sm', tier: p.rankTier });
const marks = `<svg width="36" height="40" viewBox="0 0 36 40" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 3h32v22L18 37 2 25z"/><path fill="currentColor" stroke="none" d="m18 6 2.4 5 5.6.7-4 4 .9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-4 5.6-.7z"/><path d="m8 22 10 6 10-6"/></svg>`;
const meter = (m) =>
  `<div class="xp-track" role="progressbar" aria-label="Progreso del nivel" aria-valuenow="${250 - m.remaining}" aria-valuemin="0" aria-valuemax="250"><i style="width:${(250 - m.remaining) / 2.5}%"></i></div>`;
const rules = `<details class="v3-rules"><summary>¿Cómo gano XP y medallas?</summary>
<p>La temporada da 10 XP por partida, 5 por baja, 3 por asistencia y 50 por victoria. Cada nueva división principal alcanzada en el historial da 100 XP una sola vez. Cada 250 XP subes un nivel, hasta el 100. El rango del clan cambia cada 10 niveles.</p>
<p>Desde el primer corte, cerramos cada ronda al alcanzar 7 días o el primer corte posterior. Se necesitan dos jugadores activos con datos comparables. El MVP suma 300 XP por progreso en RP (38 %), KDA (25 %), daño (20 %) y victorias (17 %). Cada liderato positivo en bajas, asistencias, victorias o RP ganados suma 150 XP. Los empates en esos cuatro rubros comparten premio.</p>
<p>Las misiones personales y colectivas acreditan XP al cerrar cada ronda. Las medallas se reconstruyen con el historial disponible. Los filtros, la carrilla y las recargas no otorgan XP. Los récords de temporada requieren 5 partidas.</p></details>`;

export function renderFame(book) {
  const { members, records, rounds, dates } = book;
  const list = [...members.values()].sort((a, b) => b.xp - a.xp || b.p.rp - a.p.rp);
  const el = document.getElementById('fame-body');
  el.innerHTML = `<div class="v3-line"><span>${book.demo ? 'DEMOSTRACIÓN · ' : ''}${dates.length} cortes · ${dates.length ? date(dates[0]) + ' — ' + date(dates.at(-1)) : 'Temporada actual'}</span><span>${rounds.length} ${rounds.length === 1 ? 'ronda cerrada' : 'rondas cerradas'}</span></div>
 <div class="v3-records">${
   records
     .map(
       (r) => `<article>
 <div class="v3-mark">${marks}</div><small>${r.title}</small><strong>${fmt(r.value)} <i>${r.unit}</i></strong>
 ${r.holders
   .map((h) => {
     const p = members.get(h.tag).p;
     return `<a href="${link(p)}">${face(p)}${esc(p.nickname)}<time>${date(h.date)}</time></a>`;
   })
   .join('')}</article>`,
     )
     .join('') || 'Faltan partidas para registrar récords.'
 }</div>
 <div class="v3-columns"><section><h2>Escalafón del clan</h2>
 ${list.map((m, i) => `<a class="v3-row" href="${link(m.p)}"><b>${i + 1}</b>${face(m.p)}<div><strong>${esc(m.p.nickname)}</strong> · Nv. ${m.level} · ${m.rank}${meter(m)}</div><span>${fmt(m.xp)} XP<small>${m.medals.length} medallas</small></span></a>`).join('')}
 ${rules}</section>
 <section><h2>La carrilla del squad</h2>
 ${list.flatMap((m) => m.aliases.map((a) => `<a class="v3-roast" href="${link(m.p)}"><strong>${a.title}</strong> · ${esc(m.p.nickname)}<p>${a.joke}</p><small>${a.reason}</small></a>`)).join('')}
 ${list.some((m) => m.aliases.some((a) => a.title === 'Campero maestro')) ? '' : `<div class="v3-roast"><strong>Campero maestro</strong> · Vacante<p>Se renta arbusto. Excelente vista al último círculo.</p></div>`}
 <p class="v3-note">Pura carrilla entre compas con 5 partidas o más. Campero maestro es quien menos muere entre los que promedian menos de 0.95 muertes y menos de una baja por partida. El arbusto queda bajo sospecha.</p></section></div>
 <h2>Archivo de medallas</h2>
 ${
   rounds
     .slice()
     .reverse()
     .map(
       (
         r,
         i,
       ) => `<details class="v3-rules" ${i === 0 ? 'open' : ''}><summary>${date(r.start)} — ${date(r.end)} · ${daysBetween(r.start, r.end)} días</summary>
 <div class="v3-awards">${
   r.medals
     .map((a) => {
       const p = members.get(a.tag).p;
       return `<a href="${link(p)}"><small>${a.title}</small>${esc(p.nickname)} · ${esc(a.value)}</a>`;
     })
     .join('') || 'Sin competencia suficiente en esta ronda.'
 }</div></details>`,
     )
     .join('') || '<p>La primera ronda cierra cuando haya cortes separados por al menos 7 días.</p>'
 }`;
  const best = list[0];
  document.getElementById('xp-link').innerHTML = best
    ? `${marks}<div><small>Salón de la fama · ${book.demo ? 'Ejemplo' : 'Líder de XP'}</small><strong>${esc(best.p.nickname)} · Nv. ${best.level} · ${best.rank}</strong></div><span>${fmt(best.xp)} XP &nbsp; →</span>`
    : 'Salón de la fama →';
}

export function periodSummary(state) {
  const { fromDate: a, toDate: b, lastEvolution: rows } = state;
  const days = daysBetween(a, b);
  const label = days > 0 ? `${date(a)} — ${date(b)} · ${days} días` : 'Un solo corte · Sin comparación';
  document.querySelectorAll('.period-presets').forEach((bar) => {
    let el = bar.nextElementSibling;
    if (!el?.matches('.period-summary')) {
      el = document.createElement('div');
      el.className = 'period-summary';
      bar.after(el);
    }
    el.innerHTML = `<b>${label}</b>${state.periodPreset === '7d' && days !== 7 ? ' · Cortes disponibles dentro de 7 días' : ''}
   <details><summary>KDA del periodo</summary><p>Solo partidas nuevas. Δ KDA indica el cambio del promedio acumulado.</p>
   ${rows.map((e) => `<div>${esc(e.nickname)} · ${e.deltaRounds > 0 ? e.deltaRounds : 0} partidas <strong>${periodKda(e)}</strong></div>`).join('')}</details>`;
  });
}
export function renderCareer(book, tag, evo) {
  const m = book?.members.get(tag.toLowerCase());
  const node = document.querySelector('#dossier-content .dossier-attrs')?.parentElement;
  if (!m || !node) return;
  const weights = [
    ['COM', 'Combate', 24],
    ['DMG', 'Daño', 22],
    ['SUR', 'Supervivencia', 14],
    ['SUP', 'Apoyo', 12],
    ['WIN', 'Victorias', 14],
    ['RNK', 'Rango', 14],
  ];
  node.insertAdjacentHTML(
    'beforebegin',
    `<section class="v3-career">
 <div class="v3-line"><strong>${marks} Nivel ${m.level} · ${m.rank}</strong><span>${fmt(m.xp)} XP</span></div>
 ${meter(m)}<p>${m.remaining ? m.remaining + ' XP para el próximo nivel' : 'Nivel máximo'} · ${m.records.length} récords · ${m.medals.length} medallas · ${m.promotions * 100} XP por ascensos · ${m.missionXp} XP por misiones</p>
 <div class="liga-links"><a href="#liga/coach/${encodeURIComponent(tag)}">Entrenador ↗</a><a href="#liga/misiones/${encodeURIComponent(tag)}">Misiones ↗</a><a href="#liga/mercado/${encodeURIComponent(tag)}">Cotización ↗</a></div>
 ${m.aliases.map((a) => `<p><b>${a.title}</b> · ${a.joke}</p>`).join('')}
 <div class="v3-awards">${m.records.map((r) => `<span>★ ${r.title} · ${fmt(r.value)} ${r.unit}</span>`).join('')}
 ${m.medals
   .slice()
   .reverse()
   .map((a) => `<span>${a.title} · ${esc(a.value)} · ${date(a.end)}</span>`)
   .join('')}</div>
 <a href="#fama">Ver Salón de la fama →</a>${rules}</section>`,
  );
  node.insertAdjacentHTML(
    'beforeend',
    `<details class="v3-rules"><summary>¿Cómo se calcula mi ${m.rating.ovr} OVR?</summary>
 <p>Cada atributo aporta su puntuación por su peso. Redondeamos la suma al entero más cercano.</p>
 ${weights.map(([k, name, w]) => `<div>${name} · ${m.rating.attrs[k]} × ${w}% <b>${((m.rating.attrs[k] * w) / 100).toFixed(2)}</b></div>`).join('')}</details>
 ${evo?.hasComparison ? `<p class="v3-note">${date(evo.fromDate)} — ${date(evo.toDate)} · KDA del periodo <b>${periodKda(evo)}</b></p>` : ''}`,
  );
}
