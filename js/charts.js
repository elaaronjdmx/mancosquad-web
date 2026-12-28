/**
 * Gráficas SVG nativas, responsivas y accesibles (sin librerías externas).
 *   1. Progreso semanal (`renderProgressChart`) con soporte fullscreen/zoom móvil.
 *   2. Barras divergentes de deltas (`renderDeltaChart`) con transición de rango inline.
 *   3. Historia personal vs promedio del equipo (`buildPersonalHistorySvg` / `renderPersonalHistoryChart`).
 *   4. Radar hexagonal 1 vs 1 (`buildDuelRadarSvg` / `renderDuelRadarChart`).
 *   5. Scatter plot Daño vs Kills/partida (`buildDamageKillsScatterSvg` / `renderDamageKillsScatter`).
 */

import { getRosterInPhotoOrder } from './config.js';
import { formatShortDate, formatSignedFixed, formatSignedInt } from './data.js';

export const CHART_METRICS = {
  rp: {
    key: 'rp',
    deltaKey: 'deltaRp',
    label: 'RP',
    unit: 'RP',
    format: (v) => Math.round(v).toLocaleString('es-MX'),
    formatDelta: (v) => `${formatSignedInt(v)} RP`,
  },
  kda: {
    key: 'kda',
    deltaKey: 'deltaKda',
    label: 'KDA',
    unit: 'KDA',
    format: (v) => Number(v).toFixed(2),
    formatDelta: (v) => formatSignedFixed(v, 2),
  },
  avgDamage: {
    key: 'avgDamage',
    deltaKey: 'deltaDamage',
    label: 'Daño promedio',
    unit: 'dmg',
    format: (v) => Number(v).toFixed(1),
    formatDelta: (v) => formatSignedFixed(v, 1),
  },
  wins: {
    key: 'wins',
    deltaKey: 'deltaWins',
    label: 'Wins',
    unit: 'wins',
    format: (v) => String(Math.round(v)),
    formatDelta: (v) => formatSignedInt(v),
  },
};

const RADAR_AXES = ['COM', 'DMG', 'SUR', 'SUP', 'WIN', 'RNK'];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMarkerShape(shape, cx, cy, r, fill, stroke) {
  switch (shape) {
    case 'diamond': {
      const pts = `${cx.toFixed(1)},${(cy - r - 1).toFixed(1)} ${(cx + r + 1).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(cy + r + 1).toFixed(1)} ${(cx - r - 1).toFixed(1)},${cy.toFixed(1)}`;
      return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="1.6" />`;
    }
    case 'square':
      return `<rect x="${(cx - r).toFixed(1)}" y="${(cy - r).toFixed(1)}" width="${(r * 2).toFixed(1)}" height="${(r * 2).toFixed(1)}" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="1.6" />`;
    case 'triangle': {
      const pts = `${cx.toFixed(1)},${(cy - r - 1.2).toFixed(1)} ${(cx + r + 1.2).toFixed(1)},${(cy + r).toFixed(1)} ${(cx - r - 1.2).toFixed(1)},${(cy + r).toFixed(1)}`;
      return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="1.6" />`;
    }
    default:
      return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.6" />`;
  }
}

/**
 * Dibuja la gráfica de líneas SVG de progreso por jugador.
 */
export function renderProgressChart(
  container,
  { history, snapshots, metricKey, hiddenSet = new Set(), fullscreen = false }
) {
  if (!container) return;
  const metric = CHART_METRICS[metricKey] || CHART_METRICS.rp;
  if (!snapshots || snapshots.length === 0 || !history || history.length === 0) {
    container.innerHTML = `<p class="chart-empty">No hay suficientes cortes semanales para graficar todavía.</p>`;
    return;
  }

  const roster = getRosterInPhotoOrder();
  const series = roster
    .map((member) => {
      const points = snapshots
        .map((date) => {
          const found = history.find(
            (h) => h.date === date && h.gamertag.toLowerCase() === member.gamertag.toLowerCase()
          );
          return found ? { date, value: Number(found[metric.key]) || 0, row: found } : null;
        })
        .filter(Boolean);
      return { member, points };
    })
    .filter((s) => s.points.length > 0);

  const visibleSeries = series.filter((s) => !hiddenSet.has(s.member.gamertag.toLowerCase()));
  const allValues = (visibleSeries.length > 0 ? visibleSeries : series).flatMap((s) =>
    s.points.map((p) => p.value)
  );

  let minVal = Math.min(...allValues);
  let maxVal = Math.max(...allValues);
  if (minVal === maxVal) {
    minVal = Math.max(0, minVal - 1);
    maxVal = maxVal + 1;
  } else {
    const pad = (maxVal - minVal) * 0.14;
    minVal = Math.max(0, minVal - pad);
    maxVal = maxVal + pad;
  }

  if (metric.key === 'rp') {
    minVal = Math.floor(minVal / 50) * 50;
    maxVal = Math.ceil(maxVal / 50) * 50;
  } else if (metric.key === 'wins') {
    minVal = 0;
    maxVal = Math.ceil(maxVal + 1);
  }

  const W = fullscreen ? Math.max(820, snapshots.length * 145) : 720;
  const H = fullscreen ? 390 : 320;
  const padL = 62;
  const padR = 28;
  const padT = 26;
  const padB = 48;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xForDate = (date) => {
    const idx = snapshots.indexOf(date);
    if (snapshots.length <= 1) return padL + plotW / 2;
    return padL + (idx / (snapshots.length - 1)) * plotW;
  };
  const yForValue = (val) => {
    const t = (val - minVal) / (maxVal - minVal || 1);
    return padT + plotH - t * plotH;
  };

  const ticks = 4;
  const gridLines = [];
  for (let i = 0; i <= ticks; i++) {
    const val = minVal + ((maxVal - minVal) * i) / ticks;
    const y = yForValue(val);
    gridLines.push(`
      <g class="chart-grid">
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" />
        <text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="13">${escapeHtml(metric.format(val))}</text>
      </g>
    `);
  }

  const xLabels = snapshots
    .map((date) => {
      const x = xForDate(date);
      return `
        <g class="chart-x-tick">
          <line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + plotH}" stroke-dasharray="3 4" />
          <text x="${x.toFixed(1)}" y="${H - 16}" text-anchor="middle" font-size="13">${escapeHtml(formatShortDate(date))}</text>
        </g>
      `;
    })
    .join('');

  const pathsSvg = visibleSeries
    .map(({ member, points }) => {
      const coords = points.map((p) => ({ x: xForDate(p.date), y: yForValue(p.value), point: p }));
      const pathD = coords
        .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
        .join(' ');
      const dashAttr = member.dash ? `stroke-dasharray="${member.dash}"` : '';

      const dots = coords
        .map((c) => {
          const tip = `${member.nickname} (${member.gamertag}) · ${formatShortDate(c.point.date)}: ${metric.format(c.point.value)} ${metric.unit} (${c.point.row.rank})`;
          return `
            <g class="chart-node" tabindex="0" role="img" aria-label="${escapeHtml(tip)}" data-tooltip="${escapeHtml(tip)}">
              <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="14" fill="transparent" />
              ${renderMarkerShape(member.marker, c.x, c.y, 4.8, '#0b1426', member.chartColor)}
            </g>
          `;
        })
        .join('');

      return `
        <g class="chart-series" data-player="${escapeHtml(member.gamertag)}">
          ${coords.length > 1 ? `<path d="${pathD}" fill="none" stroke="${member.chartColor}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" ${dashAttr} />` : ''}
          ${dots}
        </g>
      `;
    })
    .join('');

  const legendHtml = series
    .map(({ member }) => {
      const key = member.gamertag.toLowerCase();
      const isHidden = hiddenSet.has(key);
      return `
        <button
          type="button"
          class="chart-legend-pill ${isHidden ? 'is-muted' : ''}"
          data-toggle-player="${escapeHtml(key)}"
          aria-pressed="${!isHidden}"
          style="--series-color: ${member.chartColor};"
        >
          <span class="legend-swatch" aria-hidden="true"></span>
          <span>${escapeHtml(member.nickname)}</span>
        </button>
      `;
    })
    .join('');

  const uid = fullscreen ? 'progress-chart-zoom' : 'progress-chart';
  container.innerHTML = `
    <div class="chart-svg-wrap ${fullscreen ? 'chart-svg-wrap--zoom' : ''}">
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" style="${fullscreen ? `min-inline-size: ${W}px;` : ''}" role="img" aria-labelledby="${uid}-title ${uid}-desc">
        <title id="${uid}-title">Progreso semanal de ${escapeHtml(metric.label)} por jugador</title>
        <desc id="${uid}-desc">Gráfica de líneas comparando la evolución de ${escapeHtml(metric.label)} a través de ${snapshots.length} cortes.</desc>
        ${gridLines.join('')}
        ${xLabels}
        ${visibleSeries.length === 0 ? `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="#94a3b8" font-size="14">Activa al menos un jugador en la leyenda</text>` : pathsSvg}
      </svg>
      <div class="chart-tooltip" role="tooltip" hidden></div>
    </div>
    <div class="chart-legend" role="group" aria-label="Filtrar jugadores en la gráfica">
      ${legendHtml}
    </div>
  `;

  bindChartTooltips(container);
}

/**
 * Dibuja la gráfica de barras divergentes horizontales para deltas del periodo,
 * integrando la transición de rango real cuando aplica.
 */
export function renderDeltaChart(container, { evolutionRows, metricKey }) {
  if (!container) return;
  const metric = CHART_METRICS[metricKey] || CHART_METRICS.rp;
  if (!evolutionRows || evolutionRows.length === 0) {
    container.innerHTML = `<p class="chart-empty">Sin datos de comparación entre cortes.</p>`;
    return;
  }

  const rows = evolutionRows
    .map((evo) => ({
      evo,
      delta: Number(evo[metric.deltaKey]) || 0,
    }))
    .sort((a, b) => b.delta - a.delta || b.evo.curr.rp - a.evo.curr.rp);

  const maxAbs = Math.max(metric.key === 'kda' ? 0.1 : 1, ...rows.map((r) => Math.abs(r.delta)));

  const html = rows
    .map(({ evo, delta }) => {
      const pct = Math.min(100, (Math.abs(delta) / maxAbs) * 100);
      const state = delta > 0 ? 'is-pos' : delta < 0 ? 'is-neg' : 'is-flat';
      const arrow = delta > 0 ? '▲' : delta < 0 ? '▼' : '•';
      const rankBadge = evo.rankChanged
        ? `<span class="delta-rank-pill delta-rank-pill--changed">${escapeHtml(evo.prevRank)} → <strong>${escapeHtml(evo.currRank)}</strong></span>`
        : `<span class="delta-rank-pill">${escapeHtml(evo.currRank)}</span>`;
      return `
        <div class="delta-bar-row ${state}">
          <div class="delta-bar-label">
            <button type="button" class="player-link-btn delta-bar-nick" data-open-profile="${escapeHtml(evo.gamertag)}">${escapeHtml(evo.nickname)}</button>
            ${rankBadge}
          </div>
          <div class="delta-bar-track" aria-hidden="true">
            <div class="delta-bar-half delta-bar-half--neg">
              ${delta < 0 ? `<span class="delta-bar-fill" style="inline-size: ${pct.toFixed(1)}%;"></span>` : ''}
            </div>
            <span class="delta-bar-axis"></span>
            <div class="delta-bar-half delta-bar-half--pos">
              ${delta > 0 ? `<span class="delta-bar-fill" style="inline-size: ${pct.toFixed(1)}%;"></span>` : ''}
            </div>
          </div>
          <div class="delta-bar-value">
            <span aria-hidden="true">${arrow}</span>
            <span>${escapeHtml(metric.formatDelta(delta))}</span>
          </div>
        </div>
      `;
    })
    .join('');

  container.innerHTML = `<div class="delta-bars">${html}</div>`;
}

/**
 * Constructor SVG puro: curva histórica personal vs línea punteada de promedio del equipo.
 */
export function buildPersonalHistorySvg({ player, historySeries = [], teamAvgSeries = [], metricKey = 'rp' }) {
  const metric = CHART_METRICS[metricKey] || CHART_METRICS.rp;
  if (!Array.isArray(historySeries) || historySeries.length === 0) {
    return `<p class="chart-empty">Sin cortes históricos suficientes para graficar.</p>`;
  }

  const dates = [...new Set([...historySeries.map((p) => p.date), ...teamAvgSeries.map((t) => t.date)])].sort();
  const vals = [
    ...historySeries.map((p) => Number(p[metric.key]) || 0),
    ...teamAvgSeries.map((t) => Number(t[metric.key]) || 0),
  ];

  let minVal = Math.min(...vals);
  let maxVal = Math.max(...vals);
  if (minVal === maxVal) {
    minVal = Math.max(0, minVal - 1);
    maxVal = maxVal + 1;
  } else {
    const pad = (maxVal - minVal) * 0.16;
    minVal = Math.max(0, minVal - pad);
    maxVal = maxVal + pad;
  }

  const W = 680;
  const H = 270;
  const padL = 62;
  const padR = 24;
  const padT = 26;
  const padB = 46;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const span = Math.max(0.0001, maxVal - minVal);

  const xFor = (date) => {
    const idx = dates.indexOf(date);
    if (dates.length <= 1) return padL + plotW / 2;
    return padL + (idx / (dates.length - 1)) * plotW;
  };
  const yFor = (val) => padT + plotH - ((val - minVal) / span) * plotH;

  const gridLines = [];
  for (let i = 0; i <= 4; i++) {
    const val = minVal + (span * i) / 4;
    const y = yFor(val);
    gridLines.push(`
      <g class="chart-grid">
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" />
        <text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="12.5">${escapeHtml(metric.format(val))}</text>
      </g>
    `);
  }

  const xTicks = dates
    .map((d) => {
      const x = xFor(d);
      return `<text x="${x.toFixed(1)}" y="${H - 14}" text-anchor="middle" fill="#bac9de" font-size="12.5">${escapeHtml(formatShortDate(d))}</text>`;
    })
    .join('');

  const pColor = player?.chartColor || '#f2cf66';
  const pCoords = historySeries.map((pt) => ({ x: xFor(pt.date), y: yFor(Number(pt[metric.key]) || 0), pt }));
  const tCoords = teamAvgSeries.map((pt) => ({ x: xFor(pt.date), y: yFor(Number(pt[metric.key]) || 0), pt }));

  const pPath = pCoords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const tPath = tCoords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  const pDots = pCoords
    .map((c) => {
      const tip = `${player?.nickname || 'Jugador'} · ${formatShortDate(c.pt.date)}: ${metric.format(Number(c.pt[metric.key]) || 0)} ${metric.unit}`;
      return `
        <g class="chart-node" tabindex="0" role="img" aria-label="${escapeHtml(tip)}" data-tooltip="${escapeHtml(tip)}">
          <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="12" fill="transparent" />
          <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="#0b1426" stroke="${pColor}" stroke-width="2.2" />
        </g>
      `;
    })
    .join('');

  return `
    <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución personal de ${escapeHtml(player?.nickname || 'jugador')} en ${escapeHtml(metric.label)} frente al promedio del clan">
      <title>Evolución de ${escapeHtml(player?.nickname || 'jugador')} (${escapeHtml(metric.label)})</title>
      ${gridLines.join('')}
      ${xTicks}
      ${tCoords.length > 0 ? `<path d="${tPath}" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 5" opacity="0.8" />` : ''}
      ${pCoords.length > 0 ? `<path d="${pPath}" fill="none" stroke="${pColor}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />` : ''}
      ${pDots}
    </svg>
  `;
}

export function renderPersonalHistoryChart(container, opts) {
  if (!container) return;
  const svg = buildPersonalHistorySvg(opts);
  const pColor = opts?.player?.chartColor || '#f2cf66';
  container.innerHTML = `
    <div class="chart-svg-wrap">
      ${svg}
      <div class="chart-tooltip" role="tooltip" hidden></div>
    </div>
    <div class="personal-chart-legend">
      <span><i style="background:${pColor};"></i>${escapeHtml(opts?.player?.nickname || 'Jugador')}</span>
      <span><i class="is-dashed"></i>Promedio del clan</span>
    </div>
  `;
  bindChartTooltips(container);
}

/**
 * Constructor SVG puro: radar hexagonal superpuesto de 6 atributos UT para Duelo 1 vs 1.
 */
export function buildDuelRadarSvg({ playerA, playerB, ratingA, ratingB }) {
  const attrsA = ratingA?.attrs || {};
  const attrsB = ratingB?.attrs || {};
  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 108;

  const pointFor = (idx, value) => {
    const angle = (Math.PI * 2 * idx) / RADAR_AXES.length - Math.PI / 2;
    const ratio = Math.max(0, Math.min(1, (Number(value) || 0) / 100));
    return {
      x: cx + Math.cos(angle) * radius * ratio,
      y: cy + Math.sin(angle) * radius * ratio,
    };
  };

  const gridRings = [25, 50, 75, 100]
    .map((pct) => {
      const pts = RADAR_AXES.map((_, idx) => {
        const p = pointFor(idx, pct);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      }).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="rgba(186, 201, 222, 0.22)" stroke-width="1" />`;
    })
    .join('');

  const spokes = RADAR_AXES.map((label, idx) => {
    const edge = pointFor(idx, 100);
    const lbl = pointFor(idx, 122);
    const va = Math.round(Number(attrsA[label]) || 0);
    const vb = Math.round(Number(attrsB[label]) || 0);
    return `
      <line x1="${cx}" y1="${cy}" x2="${edge.x.toFixed(1)}" y2="${edge.y.toFixed(1)}" stroke="rgba(186, 201, 222, 0.22)" stroke-width="1" />
      <text x="${lbl.x.toFixed(1)}" y="${(lbl.y - 2).toFixed(1)}" text-anchor="middle" fill="#f4f7fb" font-family="JetBrains Mono, monospace" font-weight="700" font-size="12">${label}</text>
      <text x="${lbl.x.toFixed(1)}" y="${(lbl.y + 12).toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.5">
        <tspan fill="#fb7185">${va}</tspan>
        <tspan fill="#94a3b8">/</tspan>
        <tspan fill="#38bdf8">${vb}</tspan>
      </text>
    `;
  }).join('');

  const polyPts = (attrs) =>
    RADAR_AXES.map((axis, idx) => {
      const p = pointFor(idx, attrs[axis]);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(' ');

  return `
    <svg class="radar-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="Radar de atributos comparando a ${escapeHtml(playerA?.nickname || 'Jugador A')} y ${escapeHtml(playerB?.nickname || 'Jugador B')}">
      <title>Radar 1 vs 1: ${escapeHtml(playerA?.nickname || 'A')} vs ${escapeHtml(playerB?.nickname || 'B')}</title>
      ${gridRings}
      ${spokes}
      <polygon points="${polyPts(attrsA)}" fill="#f43f5e" fill-opacity="0.28" stroke="#f43f5e" stroke-width="2.5" />
      <polygon points="${polyPts(attrsB)}" fill="#38bdf8" fill-opacity="0.26" stroke="#38bdf8" stroke-width="2.5" />
    </svg>
  `;
}

export function renderDuelRadarChart(container, opts) {
  if (!container) return;
  container.innerHTML = buildDuelRadarSvg(opts);
}

/**
 * Constructor SVG puro: Scatter plot Daño promedio vs Kills/partida con 4 cuadrantes.
 */
export function buildDamageKillsScatterSvg({ players = [], avgDamage = 0, avgKpr = 0 }) {
  const list = Array.isArray(players) ? players : [];
  if (list.length === 0) {
    return `<p class="chart-empty">Sin jugadores para graficar dispersión.</p>`;
  }

  const maxDmg = Math.max(260, ...list.map((p) => Number(p.avgDamage) || 0)) * 1.12;
  const maxKpr = Math.max(1.6, ...list.map((p) => Number(p.kpr) || 0)) * 1.16;

  const W = 720;
  const H = 400;
  const padL = 62;
  const padR = 30;
  const padT = 36;
  const padB = 56;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xFor = (dmg) => padL + Math.max(0.06, Math.min(0.94, dmg / maxDmg)) * plotW;
  const yFor = (kpr) => padT + plotH - Math.max(0.08, Math.min(0.92, kpr / maxKpr)) * plotH;

  const avgX = xFor(Number(avgDamage) || 0);
  const avgY = yFor(Number(avgKpr) || 0);

  const allPts = list.map((p) => ({
    x: xFor(Number(p.avgDamage) || 0),
    y: yFor(Number(p.kpr) || 0),
  }));

  // Elige posición de etiqueta más alejada de cualquier otro círculo cercano
  const nodes = list
    .map((p, idx) => {
      const dmg = Number(p.avgDamage) || 0;
      const kpr = Number(p.kpr) || 0;
      const { x, y } = allPts[idx];
      const candidates = [
        { lx: x, ly: y + 30, anchor: 'middle' },
        { lx: x, ly: y - 24, anchor: 'middle' },
        { lx: x + 22, ly: y + 4, anchor: 'start' },
        { lx: x - 22, ly: y + 4, anchor: 'end' },
      ].filter((c) => c.lx >= padL + 16 && c.lx <= padL + plotW - 16 && c.ly >= padT + 14 && c.ly <= padT + plotH - 8);
      const best = (candidates.length ? candidates : [{ lx: x, ly: y + 30, anchor: 'middle' }])
        .map((c) => {
          const minOtherDist = allPts.reduce(
            (minD, pt, j) => (j === idx ? minD : Math.min(minD, Math.hypot(pt.x - c.lx, pt.y - (c.ly - 4)))),
            Infinity
          );
          return { ...c, score: minOtherDist };
        })
        .sort((a, b) => b.score - a.score)[0];
      const color = p.chartColor || '#38bdf8';
      const tip = `${p.nickname}: ${dmg.toFixed(1)} Daño prom. · ${kpr.toFixed(2)} Kills/p`;
      return `
        <g class="chart-node scatter-node" tabindex="0" role="button" data-open-profile="${escapeHtml(p.gamertag)}" aria-label="${escapeHtml(tip)}" data-tooltip="${escapeHtml(tip)}">
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="17" fill="${color}" fill-opacity="0.24" stroke="${color}" stroke-width="2.2" />
          <text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" fill="#f8fafc" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="12">${escapeHtml(p.initials || String(p.nickname || '??').slice(0, 2).toUpperCase())}</text>
          <text x="${best.lx.toFixed(1)}" y="${best.ly.toFixed(1)}" text-anchor="${best.anchor}" fill="#dce6f4" font-family="Inter, sans-serif" font-size="11">${escapeHtml(p.nickname)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg class="chart-svg scatter-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfica de dispersión Daño promedio contra Kills por partida">
      <title>Daño promedio vs Kills por partida</title>
      <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" rx="10" fill="rgba(11, 20, 38, 0.55)" stroke="#243554" />
      <line x1="${avgX.toFixed(1)}" y1="${padT}" x2="${avgX.toFixed(1)}" y2="${padT + plotH}" stroke="#d4af37" stroke-opacity="0.45" stroke-dasharray="5 5" />
      <line x1="${padL}" y1="${avgY.toFixed(1)}" x2="${padL + plotW}" y2="${avgY.toFixed(1)}" stroke="#d4af37" stroke-opacity="0.45" stroke-dasharray="5 5" />

      <text x="${padL + plotW - 10}" y="${padT - 10}" text-anchor="end" fill="#f2cf66" font-size="11.5" font-weight="600" opacity="0.9">Carreador letal</text>
      <text x="${padL + 10}" y="${padT - 10}" text-anchor="start" fill="#38bdf8" font-size="11.5" font-weight="600" opacity="0.88">Agresivo</text>
      <text x="${padL + plotW - 10}" y="${padT + plotH + 18}" text-anchor="end" fill="#34d399" font-size="11.5" font-weight="600" opacity="0.88">Soporte eficiente</text>
      <text x="${padL + 10}" y="${padT + plotH + 18}" text-anchor="start" fill="#bac9de" font-size="11.5" font-weight="600" opacity="0.85">En calentamiento</text>

      <text x="${padL + plotW / 2}" y="${H - 10}" text-anchor="middle" fill="#bac9de" font-size="12.5">Daño promedio por partida →</text>
      <text x="18" y="${padT + plotH / 2}" text-anchor="middle" fill="#bac9de" font-size="12.5" transform="rotate(-90 18 ${padT + plotH / 2})">Kills / partida →</text>

      ${nodes}
    </svg>
  `;
}

export function renderDamageKillsScatter(container, opts) {
  if (!container) return;
  container.innerHTML = `
    <div class="chart-svg-wrap">
      ${buildDamageKillsScatterSvg(opts)}
      <div class="chart-tooltip" role="tooltip" hidden></div>
    </div>
  `;
  bindChartTooltips(container);
}

function bindChartTooltips(container) {
  const wrap = container.querySelector('.chart-svg-wrap');
  const tooltip = container.querySelector('.chart-tooltip');
  if (!wrap || !tooltip) return;

  let activeNode = null;

  const show = (node) => {
    const text = node.getAttribute('data-tooltip');
    if (!text) return;
    activeNode = node;
    tooltip.textContent = text;
    tooltip.hidden = false;

    const wrapRect = wrap.getBoundingClientRect();
    const nodeRect = node.getBoundingClientRect();
    const halfW = Math.min(130, Math.max(60, tooltip.offsetWidth / 2 || 80));
    const rawLeft = nodeRect.left - wrapRect.left + nodeRect.width / 2;
    const rawTop = nodeRect.top - wrapRect.top - 10;
    const flipBelow = rawTop < 56;
    const minLeft = halfW + 8;
    const maxLeft = Math.max(minLeft, wrapRect.width - halfW - 8);
    tooltip.style.left = `${Math.max(minLeft, Math.min(maxLeft, rawLeft))}px`;
    tooltip.style.top = `${flipBelow ? nodeRect.bottom - wrapRect.top + 10 : rawTop}px`;
    tooltip.style.transform = flipBelow ? 'translate(-50%, 0)' : 'translate(-50%, -100%)';
  };

  const hide = () => {
    activeNode = null;
    tooltip.hidden = true;
  };

  container.querySelectorAll('.chart-node').forEach((node) => {
    node.addEventListener('mouseenter', () => show(node));
    node.addEventListener('focus', () => show(node));
    node.addEventListener('mouseleave', hide);
    node.addEventListener('blur', hide);
    node.addEventListener('click', (e) => {
      if (node.hasAttribute('data-open-profile')) return;
      e.stopPropagation();
      if (activeNode === node && !tooltip.hidden) hide();
      else show(node);
    });
  });

  container.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
  });
}
