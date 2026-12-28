import { renderAvatarHtml } from './avatars.js';
import { market, coach, metrics, challenge, plusDays } from './league-data.js';
const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const name = (p) => esc(p.nickname);
const tag = (p) => p.gamertag.toLowerCase();
const img = (p, size = 'sm') => renderAvatarHtml(p.gamertag, { size, tier: p.rankTier });
const fmt = (d) =>
  d
    ? new Date(d + 'T12:00:00Z').toLocaleDateString('es-MX', {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      })
    : 'Sin corte';
const signed = (n) => (n > 0 ? '+' + n : String(n));
const money = (n) => (n === null ? 'Sin precio' : '$' + n.toFixed(1) + ' M');
const hash = (...args) => ['#liga', ...args.map(encodeURIComponent)].join('/');
const tabs = { mercado: 'Mercado', coach: 'Entrenador', retos: 'Retos', misiones: 'Misiones' };
const titles = {
  mercado: 'Mercado de jugadores',
  coach: 'Entrenador virtual',
  retos: 'Desafíos del clan',
  misiones: 'Misiones semanales',
};
const select = (id, label, options, value) =>
  `<label>${label}<select id="lg-${id}">${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
const memberOptions = (book) => [...book.members].map(([k, m]) => [k, m.p.nickname]);
const meter = (v, max) =>
  `<div class="lg-bar"><i style="width:${100 * Math.max(0, Math.min(1, v / max))}%"></i></div>`;
const delta = (n) =>
  `<span class="${n > 0 ? 'lg-up' : n < 0 ? 'lg-down' : ''}">${n === null ? '—' : signed(n) + '%'}</span>`;
const portrait = (p) =>
  `<a class="lg-person" href="#jugador/${encodeURIComponent(p.gamertag)}">${img(p, 'lg')}<div><strong>${name(p)}</strong><small>${esc(p.rank)} · ${p.rp} RP ↗</small></div></a>`;

function chart(rows, mini = false) {
  if (rows.length < 2)
    return mini ? '—' : '<p>Se necesitan dos cortes con partidas para trazar la curva.</p>';
  const vals = rows.map((r) => r.value),
    lo = Math.min(...vals),
    hi = Math.max(...vals);
  const w = mini ? 94 : 520,
    h = mini ? 30 : 134;
  const points = rows.map((r, i) => [
    4 +
      ((w - 8) * (Date.parse(r.date) - Date.parse(rows[0].date))) /
        (Date.parse(rows.at(-1).date) - Date.parse(rows[0].date)),
    hi === lo ? h / 2 : 6 + ((h - 12) * (hi - r.value)) / (hi - lo),
  ]);
  const str = points.map((p) => p.join(',')).join(' ');
  return `<svg class="${mini ? 'lg-mini' : 'lg-curve'}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Valor de ${money(vals[0])} a ${money(vals.at(-1))}" style="color:${vals.at(-1) < vals[0] ? '#ff8695' : '#56ebcb'}">
 ${mini ? '' : `<defs><linearGradient id="lg-fade" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".32"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><polygon fill="url(#lg-fade)" points="4,${h} ${str} ${w - 4},${h}"/>`}
 <polyline points="${str}" fill="none" stroke="currentColor" stroke-width="${mini ? 2 : 3}" stroke-linejoin="round"/>
 ${mini ? '' : points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4" fill="currentColor"><title>${fmt(rows[i].date)} · ${money(vals[i])}</title></circle>`).join('')}</svg>`;
}
function exchange(book, k, compare) {
  const base = compare;
  const list = market(book.members, book.byDate, book.dates, base);
  const m = list.find((x) => tag(x.p) === k) || list[0];
  const rise = list.filter((x) => x.change > 0).sort((a, b) => b.change - a.change)[0];
  const fall = list.filter((x) => x.change < 0).sort((a, b) => a.change - b.change)[0];
  const movers = [
    [rise, 'Mayor subida', 'Hasta su mamá pidió autógrafo.'],
    [fall, 'Mayor caída', 'Se aceptan cambios por una mira x4.'],
  ];
  return `<div class="lg-layout lg-market"><div class="lg-box lg-tape"><div class="lg-between"><b>Bolsa del squad</b><small>Millones ficticios</small></div>
 ${list.map((x, i) => `<a class="lg-stock" href="${hash('mercado', tag(x.p), base || '')}" ${x === m ? 'aria-current="true"' : ''}><small>${i + 1}</small>${img(x.p)}<b>${name(x.p)}</b>${chart(x.history, true)}<strong>${money(x.value)}</strong>${delta(x.change)}</a>`).join('')}
 <p>Variación frente al ${fmt(base)}. Toca un jugador para ver su historial.</p></div>
 <div class="lg-box lg-detail">${portrait(m.p)}
 <div class="lg-price">${money(m.value)} ${delta(m.change)}</div>
 ${chart(m.history)}
 <div class="lg-between"><small>${fmt(m.history[0]?.date)}</small><small>${fmt(m.history.at(-1)?.date)}</small></div>
 <p>${m.change === null ? 'Debut en la bolsa.' : m.change > 0 ? 'Ya le puso cláusula de rescisión al control.' : m.change < 0 ? 'Compró en la cima y vendió en el lobby.' : 'Ni sube ni baja. Invirtió todo en un arbusto.'}</p>
 <div class="liga-links"><a href="${hash('coach', k)}">Ver informe →</a><a href="${hash('retos', k)}">Retar →</a></div>
 <details><summary>Historial y fórmula</summary>${m.history
   .slice()
   .reverse()
   .map((x) => `<div class="lg-between"><span>${fmt(x.date)}</span>${money(x.value)}</div>`)
   .join(
     '',
   )}<p>En millones de créditos de juego, sumamos 0.65 × OVR, RP ÷ 100, daño medio ÷ 25 y 2 × KDA. Sin dinero real ni compraventa.</p></details></div></div>
 <div class="lg-pair">${movers.map(([x, title, joke]) => `<div class="lg-box"><small>${title}</small><h3>${x ? name(x.p) + ' ' + delta(x.change) : 'Sin movimiento'}</h3><p>${x ? joke : 'El mercado anda más quieto que un campero.'}</p></div>`).join('')}</div>`;
}

function trainer(book, k) {
  const m = book.members.get(k),
    c = coach(m.p, book);
  if (!c) return '<p>Juega tu primera partida para recibir un informe.</p>';
  const r = c.recent;
  return `<div class="lg-layout"><div class="lg-box lg-detail">${portrait(m.p)}
 <small>Fortaleza · ${c.best.score}/99</small><h3>${c.best.name}</h3>${meter(c.best.score, 99)}
 <p>${m.p.rounds < 5 ? 'Informe provisional. Aún hay pocas partidas. ' : ''}Tu atributo más alto según la carta de temporada.</p>
 <small>Desde el corte anterior</small><h3>${r?.rounds ? signed(r.rp) + ' RP · ' + r.kills + ' bajas' : 'Sin actividad nueva'}</h3>
 <p>${r?.rounds ? `${r.rounds} partidas · ${r.assists} asistencias · ${r.wins} victorias` : 'El entrenador ya calentó. Falta que prendas el Xbox.'}</p>
 <div class="lg-compare"><b>Temporada</b><b>Tú</b><b>Resto</b>${c.compare.map((q) => `<span>${q.label}</span><b class="${q.avg !== null && q.value >= q.avg ? 'lg-up' : ''}">${q.value.toFixed(2)}</b><span>${q.avg?.toFixed(2) ?? '—'}</span>`).join('')}</div><p>Resto del clan · Promedio por jugador activo.</p></div>
 <div class="lg-box"><small>Plan de práctica · Según tus atributos</small>
 ${[c.focus, c.second].map((s, i) => `<section class="lg-drill"><h3>0${i + 1} / ${s.name} · ${s.score}</h3>${meter(s.score, 99)}<p>${s.plan}</p><b>«${s.joke}»</b></section>`).join('')}
 <p>Recomendaciones automáticas para tus dos atributos más bajos. El entrenamiento es libre y las misiones sí dan XP.</p>
 <a class="btn btn--primary" href="${hash('misiones', k)}">Ir a misiones →</a></div></div>`;
}
function tasks(items) {
  return items
    .map(
      (
        t,
      ) => `<section class="lg-box lg-task ${t.complete ? 'lg-done' : ''}"><div class="lg-between"><small>${t.complete ? '✓ Meta cumplida' : 'Objetivo'}</small><b>+${t.xp} XP</b></div><h3>${t.title}</h3>
 <div class="lg-between"><span>${t.label}</span><b>${t.value === null ? '—' : t.value} / ${t.goal}</b></div>${meter(t.value, t.goal)}<p>${t.complete ? t.joke : t.value === null ? 'Falta un corte comparable.' : t.value < 0 ? 'Primero hay que salir de números rojos.' : 'Faltan ' + (t.goal - t.value) + ' para completar la meta.'}</p></section>`,
    )
    .join('');
}
function missions(book, k, date) {
  const all = book.missions.slice().reverse();
  const r = all.find((r) => r.start === date) || all[0];
  if (!r) return '<p>Falta el primer corte de temporada.</p>';
  const m = book.members.get(k),
    p = r.players.get(k);
  return `<div class="lg-box lg-between">${portrait(m.p)}
 ${select(
   'round',
   'Ronda',
   all.map((x) => [
     x.start,
     fmt(x.start) +
       ' → ' +
       fmt(x.closed ? x.end : plusDays(x.start, 7)) +
       (x.closed ? ' · Cerrada' : ' · Activa'),
   ]),
   r.start,
 )}
 <div><small>${r.closed ? 'Acreditados' : 'Al cierre si mantienes las metas'}</small><h3>+${p.xp} XP</h3></div></div>
 <p>Corte al ${fmt(r.end)} · La ronda cierra en el primer corte a partir de 7 días. El saldo de misiones se suma una vez al cerrar. Acumulado de ${name(m.p)} · ${m.missionXp} XP.</p>
 <div class="lg-grid">${tasks(p.individual)}</div>
 <h2>Operación en equipo</h2><p>El bonus del squad requiere jugar en la ronda. ${p.active ? 'Ya participaste.' : 'Todavía no apareces con partidas nuevas.'}</p><div class="lg-pair">${tasks(r.group)}</div>`;
}

const recentKey = 'mancosquad:retos:3';
function saved() {
  try {
    const arr = JSON.parse(localStorage.getItem(recentKey));
    return Array.isArray(arr)
      ? arr
          .filter(
            (x) =>
              typeof x === 'string' &&
              /^#liga\/retos\/[\w-]+\/[\w-]+\/[a-z]+\/(7|14)\/\d{4}-\d{2}-\d{2}$/.test(x),
          )
          .slice(0, 10)
      : [];
  } catch {
    return [];
  }
}
function rivals(book, args) {
  const [, first, second, kind, span, date] = args;
  const opts = memberOptions(book);
  if (opts.length < 2 || !book.dates.length)
    return '<p>Se necesitan dos jugadores y un corte para abrir los retos.</p>';
  const a = book.members.has(first) ? first : opts[0][0];
  const b = book.members.has(second) && second !== a ? second : opts.find(([v]) => v !== a)[0];
  const metric = Object.hasOwn(metrics, kind) ? kind : 'kills';
  const length = span === '14' ? 14 : 7;
  const start = date || book.missions.at(-1).start;
  const c = challenge(book, { a, b, metric, length, start });
  if (!c || (date && (first !== a || second !== b || metric !== kind || String(length) !== span)))
    return '<p>Este reto no coincide con los cortes o los integrantes disponibles.</p><a class="btn btn--secondary" href="#liga/retos">Nuevo reto</a>';
  const url = hash('retos', a, b, metric, length, start);
  const sides = [book.members.get(a).p, book.members.get(b).p];
  const win = c.result === 'a' ? sides[0] : sides[1];
  const verdict =
    c.result === 'missing'
      ? 'Faltan datos comparables.'
      : c.result === 'waiting'
        ? c.closed
          ? 'Sin ganador. Faltaron partidas de al menos un rival.'
          : 'Falta que ambos registren partidas. El que parpadee primero prende el Xbox.'
        : c.result === 'tie'
          ? 'Empate técnico. Dos mancos, una sola neurona.'
          : name(win) +
            (c.closed
              ? ' ganó. Que pase a recoger su pollo y su derecho a presumir.'
              : ' va arriba. El rival ya está preparando la excusa del lag.');
  return `<div class="lg-box lg-builder">
 ${select('a', 'Rojo', opts, a)}${select('b', 'Azul', opts, b)}
 ${select('metric', 'Objetivo', Object.entries(metrics), metric)}
 ${select(
   'length',
   'Plazo',
   [
     [7, '7 días'],
     [14, '14 días'],
   ],
   length,
 )}
 ${select(
   'start',
   'Corte inicial',
   book.dates
     .slice()
     .reverse()
     .map((d) => [d, fmt(d) + (d === book.dates.at(-1) ? ' · Nuevo' : '')]),
   start,
 )}
 </div>
 <div class="lg-box lg-battle">
 <small>${c.closed ? 'Resultado final' : 'En juego'} · ${metrics[metric]} · ${fmt(start)} — ${fmt(c.closed ? c.end : c.deadline)}</small>
 <div class="lg-versus">${sides
   .map((p, i) => {
     const d = i ? c.right : c.left;
     return `<div>${img(p, 'lg')}<b>${name(p)}</b><strong>${d?.[metric] ?? '—'}</strong><small>${d?.rounds ?? '—'} partidas</small></div>`;
   })
   .join('<em>VS</em>')}</div>
 <h3>${verdict}</h3>
 <p>Actualizado al ${fmt(c.end)} · Gana el valor más alto. Cada rival debe jugar. Cierre en el primer corte desde el ${fmt(c.deadline)}.${metric === 'kda' ? ' KDA = (bajas + asistencias) / muertes, con divisor mínimo de 1.' : ''}</p>
 <div class="liga-links"><button data-save="${url}">Guardar reto</button><button data-copy="${url}">Copiar enlace</button><a href="${hash('retos', a, b, metric, length, book.dates.at(-1))}">Empezar desde el último corte</a></div>
 </div>
 <p>El enlace conserva los rivales, el objetivo y el inicio. Compártelo para consultar el mismo marcador al actualizar la hoja. Los retos amistosos no dan XP.</p>
 <h2>Guardados en este dispositivo</h2>
 <div class="lg-saved">${
   saved()
     .map((h) => {
       const [, , x, y, z, n, s] = h.split('/');
       if (!book.members.has(x) || !book.members.has(y) || !Object.hasOwn(metrics, z)) return '';
       return `<div class="lg-between"><a href="${h}">${name(book.members.get(x).p)} vs ${name(book.members.get(y).p)} · ${metrics[z]} · ${fmt(s)} · ${n} días</a><button data-remove="${h}">Quitar</button></div>`;
     })
     .join('') || 'Guarda tu primer reto para seguirlo aquí.'
 }</div>`;
}

export function renderLeague(state) {
  const { route, book } = state;
  if (route?.view !== 'liga' || !book) return;
  const args = (route.args || []).map((s) => s.toLowerCase());
  const tab = Object.hasOwn(tabs, args[0]) ? args[0] : 'mercado';
  const el = document.getElementById('liga-body');
  if (!book.members.size) {
    el.textContent = 'Sin jugadores disponibles.';
    return;
  }
  const k = book.members.has(args[1]) ? args[1] : tag(book.market[0].p);
  document.getElementById('liga-title').textContent = titles[tab];
  document.getElementById('liga-tabs').innerHTML = Object.entries(tabs)
    .map(([id, label]) => `<a href="${hash(id, k)}" ${id === tab ? 'aria-current="page"' : ''}>${label}</a>`)
    .join('');
  el.dataset.tab = tab;
  el.dataset.player = k;
  el.classList.toggle('lg-chosen', tab === 'mercado' && book.members.has(args[1]));
  const bases = book.dates.slice(0, -1).reverse();
  const ref = bases.includes(args[2])
    ? args[2]
    : bases.filter((d) => d >= plusDays(book.dates.at(-1), -7)).at(-1) || bases[0];
  el.innerHTML =
    `<div class="lg-between lg-date"><small>${book.demo ? 'Datos de demostración' : esc(state.data.seasonLabel)} · Corte del ${fmt(book.dates.at(-1))}</small>${
      tab === 'coach' || tab === 'misiones'
        ? select('person', 'Jugador', memberOptions(book), k)
        : tab === 'mercado' && bases.length
          ? select(
              'ref',
              'Comparar con',
              bases.map((d) => [d, fmt(d)]),
              ref,
            )
          : ''
    }</div>` +
    (tab === 'mercado'
      ? exchange(book, k, ref)
      : tab === 'coach'
        ? trainer(book, k)
        : tab === 'retos'
          ? rivals(book, args)
          : missions(book, k, args[2]));
}
export function initLeague(state, toast) {
  const el = document.getElementById('liga-body');
  const read = (id) => document.getElementById('lg-' + id)?.value;
  el.addEventListener('change', (e) => {
    const t = el.dataset.tab;
    if (t === 'mercado') {
      location.hash = hash(t, el.dataset.player, read('ref'));
      return;
    }
    if (t === 'retos') {
      let a = read('a'),
        b = read('b');
      if (a === b) {
        const other = memberOptions(state.book).find(([v]) => v !== a)[0];
        if (e.target.id === 'lg-b') a = other;
        else b = other;
      }
      location.hash = hash(t, a, b, read('metric'), read('length'), read('start'));
    } else location.hash = hash(t, read('person'), ...(read('round') ? [read('round')] : []));
  });
  el.addEventListener('click', async (e) => {
    const { copy, save, remove } = e.target.dataset;
    if (copy) {
      const url = location.origin + location.pathname + copy;
      try {
        await navigator.clipboard.writeText(url);
        toast('Reto copiado. Ahora sí, sin excusas.', 'success');
      } catch {
        window.prompt('Copia el enlace del reto', url);
      }
    }
    if (save || remove) {
      const next = saved().filter((h) => h !== (save || remove));
      if (save) next.unshift(save);
      try {
        localStorage.setItem(recentKey, JSON.stringify(next.slice(0, 10)));
        renderLeague(state);
        toast(save ? 'Reto guardado en este dispositivo.' : 'Reto eliminado de este dispositivo.', 'success');
      } catch {
        toast('El navegador no permitió guardar. Copia el enlace.');
      }
    }
  });
}
