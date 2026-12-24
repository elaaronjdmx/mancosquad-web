/**
 * Gráficas SVG nativas, responsivas y accesibles (sin librerías externas).
 *   1. Evolución por jugador (`renderProgressChart`) con patrones de línea + marcadores.
 *   2. Comparativa de deltas semanales (`renderDeltaChart`) en barras divergentes.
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
      const pts = `${cx},${cy - r - 1} ${cx + r + 1},${cy} ${cx},${cy + r + 1} ${cx - r - 1},${cy}`;
      return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />`;
    }
    case 'square':
      return `<rect x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />`;
    case 'triangle': {
      const pts = `${cx},${cy - r - 1.2} ${cx + r + 1.2},${cy + r} ${cx - r - 1.2},${cy + r}`;
      return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />`;
    }
    default:
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />`;
  }
}

/**
 * Dibuja la gráfica de líneas SVG de progreso por jugador.
 */
export function renderProgressChart(container, { history, snapshots, metricKey, hiddenSet }) {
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

  const W = 760;
  const H = 310;
  const padL = 58;
  const padR = 28;
  const padT = 24;
  const padB = 46;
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

  // Líneas de cuadrícula horizontales (5 pasos)
  const ticks = 4;
  const gridLines = [];
  for (let i = 0; i <= ticks; i++) {
    const val = minVal + ((maxVal - minVal) * i) / ticks;
    const y = yForValue(val);
    gridLines.push(`
      <g class="chart-grid">
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" />
        <text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end">${escapeHtml(metric.format(val))}</text>
      </g>
    `);
  }

  // Etiquetas del eje X
  const xLabels = snapshots
    .map((date) => {
      const x = xForDate(date);
      return `
        <g class="chart-x-tick">
          <line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + plotH}" stroke-dasharray="3 4" />
          <text x="${x.toFixed(1)}" y="${H - 18}" text-anchor="middle">${escapeHtml(formatShortDate(date))}</text>
        </g>
      `;
    })
    .join('');

  // Series SVG
  const pathsSvg = visibleSeries
    .map(({ member, points }) => {
      const coords = points.map((p) => ({
        x: xForDate(p.date),
        y: yForValue(p.value),
        point: p,
      }));
      const pathD = coords
        .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
        .join(' ');
      const dashAttr = member.dash ? `stroke-dasharray="${member.dash}"` : '';

      const dots = coords
        .map((c) => {
          const tip = `${member.nickname} (${member.gamertag}) · ${formatShortDate(c.point.date)}: ${metric.format(c.point.value)} ${metric.unit} (${c.point.row.rank})`;
          return `
            <g class="chart-node" tabindex="0" role="img" aria-label="${escapeHtml(tip)}" data-tooltip="${escapeHtml(tip)}">
              <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="12" fill="transparent" />
              ${renderMarkerShape(member.marker, c.x, c.y, 4.5, '#0b1426', member.chartColor)}
            </g>
          `;
        })
        .join('');

      return `
        <g class="chart-series" data-player="${escapeHtml(member.gamertag)}">
          ${coords.length > 1 ? `<path d="${pathD}" fill="none" stroke="${member.chartColor}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" ${dashAttr} />` : ''}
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

  container.innerHTML = `
    <div class="chart-svg-wrap">
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="progress-chart-title progress-chart-desc">
        <title id="progress-chart-title">Progreso semanal de ${escapeHtml(metric.label)} por jugador</title>
        <desc id="progress-chart-desc">Gráfica de líneas comparando la evolución de ${escapeHtml(metric.label)} a través de ${snapshots.length} cortes semanales.</desc>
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
 * Dibuja la gráfica de barras divergentes horizontales para deltas semanales.
 */
export function renderDeltaChart(container, { evolutionRows, metricKey }) {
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

  const maxAbs = Math.max(
    metric.key === 'kda' ? 0.1 : 1,
    ...rows.map((r) => Math.abs(r.delta))
  );

  const html = rows
    .map(({ evo, delta }) => {
      const pct = Math.min(100, (Math.abs(delta) / maxAbs) * 100);
      const state = delta > 0 ? 'is-pos' : delta < 0 ? 'is-neg' : 'is-flat';
      const arrow = delta > 0 ? '▲' : delta < 0 ? '▼' : '•';
      return `
        <div class="delta-bar-row ${state}">
          <div class="delta-bar-label">
            <span class="delta-bar-nick">${escapeHtml(evo.nickname)}</span>
            <span class="delta-bar-tag">${escapeHtml(evo.gamertag)}</span>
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

function bindChartTooltips(container) {
  const wrap = container.querySelector('.chart-svg-wrap');
  const tooltip = container.querySelector('.chart-tooltip');
  if (!wrap || !tooltip) return;

  const show = (node) => {
    const text = node.getAttribute('data-tooltip');
    if (!text) return;
    tooltip.textContent = text;
    tooltip.hidden = false;

    const wrapRect = wrap.getBoundingClientRect();
    const nodeRect = node.getBoundingClientRect();
    const left = nodeRect.left - wrapRect.left + nodeRect.width / 2;
    const top = nodeRect.top - wrapRect.top - 10;
    tooltip.style.left = `${Math.max(90, Math.min(wrapRect.width - 90, left))}px`;
    tooltip.style.top = `${Math.max(8, top)}px`;
  };

  const hide = () => {
    tooltip.hidden = true;
  };

  container.querySelectorAll('.chart-node').forEach((node) => {
    node.addEventListener('mouseenter', () => show(node));
    node.addEventListener('focus', () => show(node));
    node.addEventListener('mouseleave', hide);
    node.addEventListener('blur', hide);
  });
}
