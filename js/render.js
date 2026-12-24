/**
 * Renderizado declarativo de las 6 secciones tácticas de MANCOSQUAD.
 */

import { renderAvatarHtml } from './avatars.js';
import {
  computeSquadSummary,
  formatShortDate,
  formatSignedFixed,
  formatSignedInt,
  groupByTier,
  TIER_META,
} from './data.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Emblema SVG minimalista por división Ranked.
 */
function renderTierShieldSvg(tier) {
  const meta = TIER_META[tier] || TIER_META.Unranked;
  return `
    <svg class="tier-shield" viewBox="0 0 36 40" width="28" height="31" aria-hidden="true" focusable="false">
      <path
        d="M18 2L33 8v12c0 9.2-6.4 15.6-15 18-8.6-2.4-15-8.8-15-18V8L18 2z"
        fill="${meta.color}"
        fill-opacity="0.18"
        stroke="${meta.color}"
        stroke-width="2"
      />
      <path
        d="M18 8l8 3.2v7.3c0 5-3.4 8.7-8 10.3-4.6-1.6-8-5.3-8-10.3v-7.3L18 8z"
        fill="${meta.color}"
        fill-opacity="0.34"
      />
      <circle cx="18" cy="18.5" r="3" fill="${meta.accent}" />
    </svg>
  `;
}

/**
 * Icono SVG sutil de caja Airdrop para los Destacados de la Semana.
 */
function renderHighlightIcon(id) {
  switch (id) {
    case 'mvp':
      return `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />
        </svg>
      `;
    case 'rp':
      return `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
          <polyline points="17 6 23 6 23 12" />
        </svg>
      `;
    case 'sniper':
    case 'damage':
      return `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <line x1="12" y1="2" x2="12" y2="6" />
          <line x1="12" y1="18" x2="12" y2="22" />
          <line x1="2" y1="12" x2="6" y2="12" />
          <line x1="18" y1="12" x2="22" y2="12" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        </svg>
      `;
    case 'support':
      return `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6.3 5.5 5.5 0 0 1 21.5 12c-2.5 4.5-9.5 9-9.5 9z" />
          <path d="M12 9v6M9 12h6" />
        </svg>
      `;
    case 'manco':
      return `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <circle cx="9" cy="10" r="1" fill="currentColor" />
          <circle cx="15" cy="10" r="1" fill="currentColor" />
          <path d="M8.5 15c1.1 1.4 2.2 2 3.5 2s2.4-.6 3.5-2" />
        </svg>
      `;
    default:
      return `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
          <path d="M4 22h16" />
          <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
          <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
          <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
        </svg>
      `;
  }
}

/**
 * Sección 1: Metadatos y KPIs globales del Hero.
 */
export function renderHeroMeta(data) {
  const seasonEl = document.getElementById('hero-season');
  const updatedEl = document.getElementById('hero-updated');
  const sourceBadge = document.getElementById('source-status-badge');
  const demoBanner = document.getElementById('demo-banner');
  const kpiContainer = document.getElementById('hero-kpis');

  if (seasonEl) {
    seasonEl.textContent = `${data.seasonLabel} • ${data.mode} • Xbox`;
  }

  if (updatedEl) {
    updatedEl.textContent = data.lastUpdated ? data.lastUpdated : 'Sin fecha registrada';
  }

  if (sourceBadge) {
    if (data.isDemoFallback) {
      sourceBadge.className = 'status-pill status-pill--demo';
      sourceBadge.innerHTML = `<span class="status-dot" aria-hidden="true"></span><span>Modo demostración</span>`;
    } else {
      sourceBadge.className = 'status-pill status-pill--live';
      sourceBadge.innerHTML = `<span class="status-dot" aria-hidden="true"></span><span>Conectado en vivo</span>`;
    }
  }

  if (demoBanner) {
    demoBanner.hidden = !data.isDemoFallback;
  }

  if (kpiContainer) {
    const summary = computeSquadSummary(data.resumenActual);
    kpiContainer.innerHTML = `
      <div class="kpi-tile">
        <span class="kpi-label">Integrantes</span>
        <strong class="kpi-value">${summary.playerCount}</strong>
        <span class="kpi-sub">Escuadra fija Xbox</span>
      </div>
      <div class="kpi-tile">
        <span class="kpi-label">RP promedio</span>
        <strong class="kpi-value">${summary.avgRp.toLocaleString('es-MX')}</strong>
        <span class="kpi-sub">Media del clan</span>
      </div>
      <div class="kpi-tile">
        <span class="kpi-label">KDA global</span>
        <strong class="kpi-value">${summary.squadKda.toFixed(2)}</strong>
        <span class="kpi-sub">${summary.totalKills}K · ${summary.totalAssists}A · ${summary.totalDeaths}D</span>
      </div>
      <div class="kpi-tile">
        <span class="kpi-label">Wins totales</span>
        <strong class="kpi-value">${summary.totalWins}</strong>
        <span class="kpi-sub">${summary.squadWinPct.toFixed(1)}% en ${summary.totalRounds} partidas</span>
      </div>
      <div class="kpi-tile">
        <span class="kpi-label">Daño prom.</span>
        <strong class="kpi-value">${summary.avgDamage.toFixed(1)}</strong>
        <span class="kpi-sub">Ponderado por partida</span>
      </div>
    `;
  }
}

/**
 * Sección 2: Rankings lado a lado (KDA y Wins).
 */
const PODIUM_METRICS = {
  kda: {
    key: 'kda',
    label: 'KDA',
    unit: 'KDA',
    format: (p) => p.kda.toFixed(2),
    sub: (p) => `${p.kills}K / ${p.assists}A / ${p.deaths}D`,
  },
  wins: {
    key: 'wins',
    label: 'Wins',
    unit: 'Wins',
    format: (p) => String(p.wins),
    sub: (p) => `${p.winPct.toFixed(1)}% · ${p.rounds} partidas`,
  },
  avgDamage: {
    key: 'avgDamage',
    label: 'Daño',
    unit: 'Daño',
    format: (p) => p.avgDamage.toFixed(1),
    sub: (p) => `${p.kills} kills · ${p.rounds} partidas`,
  },
  rp: {
    key: 'rp',
    label: 'RP',
    unit: 'RP',
    format: (p) => p.rp.toLocaleString('es-MX'),
    sub: (p) => `${p.rank} · ${p.kda.toFixed(2)} KDA`,
  },
};

/**
 * Sección 2: Podio animado Top 3 + lista #4–#7 según pestaña (KDA / Wins / Daño / RP).
 */
export function renderRankings(players, metricKey = 'kda') {
  const podiumEl = document.getElementById('podium-stage');
  const restEl = document.getElementById('podium-rest-list');
  if (!podiumEl || !restEl) return;

  const metric = PODIUM_METRICS[metricKey] || PODIUM_METRICS.kda;
  const sorted = players
    .slice()
    .sort((a, b) => (Number(b[metric.key]) || 0) - (Number(a[metric.key]) || 0) || b.rp - a.rp);

  const top3 = sorted.slice(0, 3);
  const slots = [
    { pos: 2, player: top3[1], cls: 'podium-slot--2', medal: '🥈' },
    { pos: 1, player: top3[0], cls: 'podium-slot--1', medal: '🥇' },
    { pos: 3, player: top3[2], cls: 'podium-slot--3', medal: '🥉' },
  ].filter((s) => Boolean(s.player));

  podiumEl.innerHTML = slots
    .map(({ pos, player, cls, medal }) => {
      const meta = TIER_META[player.rankTier] || TIER_META.Silver;
      return `
        <article class="podium-slot ${cls}" style="--tier-color: ${meta.color};">
          <div class="podium-card">
            <span class="podium-medal" aria-hidden="true">${medal}</span>
            <span class="podium-pos-label">#${pos}</span>
            ${renderAvatarHtml(player.gamertag, { size: pos === 1 ? 'lg' : 'md', tier: player.rankTier })}
            <h3 class="podium-name">${escapeHtml(player.nickname)}</h3>
            <span class="podium-tag">${escapeHtml(player.gamertag)}</span>
            <strong class="podium-value">${escapeHtml(metric.format(player))}</strong>
            <span class="podium-unit">${escapeHtml(metric.unit)}</span>
            <span class="podium-sub">${escapeHtml(metric.sub(player))}</span>
          </div>
          <div class="podium-pedestal" aria-hidden="true"><span>${pos}</span></div>
        </article>
      `;
    })
    .join('');

  podiumEl.classList.remove('is-animated');
  void podiumEl.offsetWidth;
  podiumEl.classList.add('is-animated');

  const rest = sorted.slice(3);
  const maxVal = Math.max(0.1, Number(sorted[0]?.[metric.key]) || 0.1);

  restEl.innerHTML = rest
    .map((p, idx) => {
      const pos = idx + 4;
      const pct = Math.max(4, ((Number(p[metric.key]) || 0) / maxVal) * 100);
      return `
        <li class="rank-row">
          <span class="rank-pos" aria-label="Posición ${pos}">${pos}</span>
          ${renderAvatarHtml(p.gamertag, { size: 'sm', tier: p.rankTier })}
          <div class="rank-info">
            <div class="rank-names">
              <strong>${escapeHtml(p.nickname)}</strong>
              <span class="rank-gamertag">${escapeHtml(p.gamertag)}</span>
            </div>
            <div class="rank-bar-track ${metric.key === 'wins' || metric.key === 'rp' ? 'rank-bar-track--gold' : ''}" aria-hidden="true">
              <span class="rank-bar-fill" style="inline-size: ${pct.toFixed(1)}%;"></span>
            </div>
            <span class="rank-meta">${escapeHtml(metric.sub(p))}</span>
          </div>
          <div class="rank-score">
            <strong>${escapeHtml(metric.format(p))}</strong>
            <span>${escapeHtml(metric.unit)}</span>
          </div>
        </li>
      `;
    })
    .join('');
}

/**
 * Sección 3: Panel de Ranked Tier actual con cartas coleccionables flip al tocar.
 */
export function renderTierPanel(players, evolutionRows = []) {
  const grid = document.getElementById('tier-grid');
  if (!grid) return;

  const evoByTag = new Map((evolutionRows || []).map((e) => [e.gamertag.toLowerCase(), e]));
  const groups = groupByTier(players);

  grid.innerHTML = groups
    .map(({ tier, meta, players: tierPlayers }) => {
      const cardsHtml =
        tierPlayers.length > 0
          ? tierPlayers
              .map((p) => {
                const evo = evoByTag.get(p.gamertag.toLowerCase());
                const weeklyBadge =
                  evo && evo.hasComparison
                    ? `<span class="card-back-delta">${formatSignedInt(evo.deltaRp)} RP · ${formatSignedFixed(evo.deltaKda, 2)} KDA</span>`
                    : '';
                return `
                  <div class="collectible-card" style="--tier-color: ${meta.color}; --tier-accent: ${meta.accent};" data-card-gamertag="${escapeHtml(p.gamertag)}">
                    <div class="collectible-card-inner">
                      <button
                        type="button"
                        class="collectible-face collectible-front"
                        data-flip-card
                        aria-pressed="false"
                        aria-label="Voltear carta de ${escapeHtml(p.nickname)}"
                      >
                        <div class="card-top-row">
                          <span class="tier-sub-badge">${escapeHtml(p.rank)}</span>
                          <span class="tier-rp">${p.rp.toLocaleString('es-MX')} RP</span>
                        </div>
                        <span class="card-flip-badge" aria-hidden="true">
                          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" focusable="false">
                            <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                            <path d="M3 3v5h5" />
                            <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                            <path d="M21 21v-5h-5" />
                          </svg>
                        </span>
                        <div class="card-avatar-wrap">
                          ${renderAvatarHtml(p.gamertag, { size: 'lg', tier: p.rankTier })}
                        </div>
                        <div class="card-identity">
                          <strong>${escapeHtml(p.nickname)}</strong>
                          <span>${escapeHtml(p.gamertag)}</span>
                        </div>
                        <div class="card-mini-stats">
                          <div><b>${p.kda.toFixed(2)}</b><span>KDA</span></div>
                          <div><b>${p.wins}</b><span>Wins</span></div>
                          <div><b>${p.avgDamage.toFixed(0)}</b><span>Daño</span></div>
                        </div>
                        <span class="card-flip-hint">Toca para voltear ↻</span>
                      </button>

                      <div class="collectible-face collectible-back" aria-hidden="true">
                        <div class="card-top-row">
                          <strong>${escapeHtml(p.nickname)}</strong>
                          <span class="tier-sub-badge">${escapeHtml(p.rank)}</span>
                        </div>
                        <dl class="card-back-grid">
                          <div><dt>Partidas</dt><dd>${p.rounds}</dd></div>
                          <div><dt>Win %</dt><dd>${p.winPct.toFixed(1)}%</dd></div>
                          <div><dt>Kills</dt><dd>${p.kills}</dd></div>
                          <div><dt>Deaths</dt><dd>${p.deaths}</dd></div>
                          <div><dt>Assists</dt><dd>${p.assists}</dd></div>
                          <div><dt>Daño</dt><dd>${p.avgDamage.toFixed(1)}</dd></div>
                        </dl>
                        ${weeklyBadge}
                        <div class="card-back-actions">
                          <button type="button" class="btn btn--secondary btn--share" data-share-player="${escapeHtml(p.gamertag)}">
                            <span aria-hidden="true">📲</span>
                            <span>Compartir</span>
                          </button>
                          <button type="button" class="btn btn--ghost btn--flip-back" data-flip-card>
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                              <path d="M3 3v5h5" />
                            </svg>
                            <span>Volver</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                `;
              })
              .join('')
          : `<p class="tier-empty">Sin jugadores en ${escapeHtml(meta.label)} actualmente</p>`;

      return `
        <article class="tier-card tier-card--${tier.toLowerCase()}" style="--tier-color: ${meta.color}; --tier-accent: ${meta.accent};">
          <header class="tier-card-header">
            <div class="tier-card-title">
              ${renderTierShieldSvg(tier)}
              <div>
                <h3>${escapeHtml(meta.label)}</h3>
                <span>${tierPlayers.length} ${tierPlayers.length === 1 ? 'jugador' : 'jugadores'}</span>
              </div>
            </div>
          </header>
          <div class="collectible-grid">
            ${cardsHtml}
          </div>
        </article>
      `;
    })
    .join('');
}

/**
 * Sección Duelo 1 vs 1: selectores y barras enfrentadas de stats reales.
 */
export function renderDuelControls(players, tagA, tagB) {
  const selectA = document.getElementById('duel-player-a');
  const selectB = document.getElementById('duel-player-b');
  if (!selectA || !selectB) return;

  const sorted = players.slice().sort((a, b) => b.rp - a.rp);
  const buildOpts = (selected) =>
    sorted
      .map(
        (p) =>
          `<option value="${escapeHtml(p.gamertag)}" ${p.gamertag.toLowerCase() === String(selected || '').toLowerCase() ? 'selected' : ''}>${escapeHtml(p.nickname)} (${escapeHtml(p.rank)})</option>`
      )
      .join('');

  selectA.innerHTML = buildOpts(tagA);
  selectB.innerHTML = buildOpts(tagB);
}

export function renderDuelComparison(players, tagA, tagB) {
  const arena = document.getElementById('duel-arena');
  if (!arena || players.length < 2) return;

  const find = (tag) => players.find((p) => p.gamertag.toLowerCase() === String(tag || '').toLowerCase());
  const a = find(tagA) || players[0];
  const b = find(tagB) || players[1] || players[0];

  const stats = [
    { label: 'RP', va: a.rp, vb: b.rp, fmt: (v) => v.toLocaleString('es-MX') },
    { label: 'KDA', va: a.kda, vb: b.kda, fmt: (v) => v.toFixed(2) },
    { label: 'Daño prom.', va: a.avgDamage, vb: b.avgDamage, fmt: (v) => v.toFixed(1) },
    { label: 'Wins', va: a.wins, vb: b.wins, fmt: (v) => String(v) },
    { label: 'Win %', va: a.winPct, vb: b.winPct, fmt: (v) => `${v.toFixed(1)}%` },
    { label: 'Kills', va: a.kills, vb: b.kills, fmt: (v) => String(v) },
    { label: 'Assists', va: a.assists, vb: b.assists, fmt: (v) => String(v) },
  ];

  let scoreA = 0;
  let scoreB = 0;
  stats.forEach((s) => {
    if (s.va > s.vb) scoreA++;
    else if (s.vb > s.va) scoreB++;
  });

  const metaA = TIER_META[a.rankTier] || TIER_META.Silver;
  const metaB = TIER_META[b.rankTier] || TIER_META.Silver;

  const rowsHtml = stats
    .map((s) => {
      const max = Math.max(0.01, s.va, s.vb);
      const pctA = Math.max(s.va > 0 ? 6 : 0, (s.va / max) * 100);
      const pctB = Math.max(s.vb > 0 ? 6 : 0, (s.vb / max) * 100);
      const winA = s.va > s.vb;
      const winB = s.vb > s.va;
      return `
        <div class="duel-stat-row">
          <div class="duel-side duel-side--a ${winA ? 'is-winner' : ''}">
            <span class="duel-val">${winA ? '<span aria-hidden="true">★</span> ' : ''}${escapeHtml(s.fmt(s.va))}</span>
            <div class="duel-track"><span style="inline-size: ${pctA.toFixed(1)}%;"></span></div>
          </div>
          <span class="duel-stat-label">${escapeHtml(s.label)}</span>
          <div class="duel-side duel-side--b ${winB ? 'is-winner' : ''}">
            <div class="duel-track"><span style="inline-size: ${pctB.toFixed(1)}%;"></span></div>
            <span class="duel-val">${escapeHtml(s.fmt(s.vb))}${winB ? ' <span aria-hidden="true">★</span>' : ''}</span>
          </div>
        </div>
      `;
    })
    .join('');

  arena.innerHTML = `
    <div class="duel-header">
      <div class="duel-fighter">
        ${renderAvatarHtml(a.gamertag, { size: 'lg', tier: a.rankTier })}
        <strong>${escapeHtml(a.nickname)}</strong>
        <span class="accordion-tier-pill" style="--tier-color: ${metaA.color};">${escapeHtml(a.rank)}</span>
      </div>
      <div class="duel-scoreboard" aria-label="Marcador ${scoreA} contra ${scoreB}">
        <span class="duel-score ${scoreA > scoreB ? 'is-leading' : ''}">${scoreA}</span>
        <span class="duel-vs-badge">VS</span>
        <span class="duel-score ${scoreB > scoreA ? 'is-leading' : ''}">${scoreB}</span>
      </div>
      <div class="duel-fighter">
        ${renderAvatarHtml(b.gamertag, { size: 'lg', tier: b.rankTier })}
        <strong>${escapeHtml(b.nickname)}</strong>
        <span class="accordion-tier-pill" style="--tier-color: ${metaB.color};">${escapeHtml(b.rank)}</span>
      </div>
    </div>
    <div class="duel-bars">${rowsHtml}</div>
  `;
}

/**
 * Sección 4: Tabla completa de estadísticas (con data-value crudo para ordenamiento preciso).
 */
export function renderFullStatsTable(players) {
  const table = document.getElementById('full-stats-table');
  const tbody = table?.querySelector('tbody');
  if (!table || !tbody) return;

  // Orden inicial por RP descendente
  const sorted = players.slice().sort((a, b) => b.rp - a.rp || b.kda - a.kda);

  // Etiquetas de columna para vista apilada en contenedores estrechos
  const labels = [
    'Jugador',
    'Rango',
    'RP',
    'Partidas',
    'Kills',
    'Deaths',
    'Assists',
    'Wins',
    'Win %',
    'Daño prom.',
    'KDA',
  ];
  labels.forEach((lbl, idx) => table.style.setProperty(`--label-${idx + 1}`, `"${lbl}"`));

  tbody.innerHTML = sorted
    .map((p) => {
      const meta = TIER_META[p.rankTier] || TIER_META.Unranked;
      const rankSortValue = (10 - p.rankOrder) * 100000 + p.rp;
      return `
        <tr data-gamertag="${escapeHtml(p.gamertag)}">
          <th scope="row" data-value="${escapeHtml(p.nickname)}">
            <div class="table-player">
              ${renderAvatarHtml(p.gamertag, { size: 'xs', tier: p.rankTier })}
              <div>
                <strong>${escapeHtml(p.nickname)}</strong>
                <span>${escapeHtml(p.gamertag)}</span>
              </div>
            </div>
          </th>
          <td data-value="${rankSortValue}">
            <span class="rank-chip" style="--tier-color: ${meta.color};">
              <span class="rank-chip-dot" aria-hidden="true"></span>
              <span>${escapeHtml(p.rank)}</span>
            </span>
          </td>
          <td class="num" data-value="${p.rp}">${p.rp.toLocaleString('es-MX')}</td>
          <td class="num" data-value="${p.rounds}">${p.rounds}</td>
          <td class="num" data-value="${p.kills}">${p.kills}</td>
          <td class="num" data-value="${p.deaths}">${p.deaths}</td>
          <td class="num" data-value="${p.assists}">${p.assists}</td>
          <td class="num" data-value="${p.wins}">${p.wins}</td>
          <td class="num" data-value="${p.winPct}">${p.winPct.toFixed(1)}%</td>
          <td class="num" data-value="${p.avgDamage}">${p.avgDamage.toFixed(1)}</td>
          <td class="num kda-cell" data-value="${p.kda}">
            <strong>${p.kda.toFixed(2)}</strong>
          </td>
        </tr>
      `;
    })
    .join('');

  // Restablecer estado visual de aria-sort en RP descendente
  const headerCells = table.tHead?.rows[0]?.cells || [];
  for (const th of headerCells) {
    th.removeAttribute('aria-sort');
  }
  const rpHeader = table.querySelector('th[data-col="rp"]');
  rpHeader?.setAttribute('aria-sort', 'descending');
}

/**
 * Sección 5: Selectores de cortes y tabla de deltas semanales.
 */
export function renderEvolutionControls(snapshots, fromDate, toDate) {
  const fromSelect = document.getElementById('evo-from-select');
  const toSelect = document.getElementById('evo-to-select');
  const labelEl = document.getElementById('evo-range-summary');

  if (!fromSelect || !toSelect) return;

  if (snapshots.length === 0) {
    fromSelect.innerHTML = `<option value="">Sin cortes</option>`;
    toSelect.innerHTML = `<option value="">Sin cortes</option>`;
    fromSelect.disabled = true;
    toSelect.disabled = true;
    if (labelEl) labelEl.textContent = 'Aún no hay registros en "Historial Semanal".';
    return;
  }

  fromSelect.disabled = snapshots.length < 2;
  toSelect.disabled = snapshots.length < 2;

  const options = (selectedVal) =>
    snapshots
      .map(
        (d) =>
          `<option value="${escapeHtml(d)}" ${d === selectedVal ? 'selected' : ''}>${escapeHtml(d)} (${escapeHtml(formatShortDate(d))})</option>`
      )
      .join('');

  fromSelect.innerHTML = options(fromDate);
  toSelect.innerHTML = options(toDate);

  if (labelEl) {
    if (snapshots.length >= 2 && fromDate && toDate && fromDate !== toDate) {
      labelEl.textContent = `Comparando ${formatShortDate(toDate)} vs ${formatShortDate(fromDate)}`;
    } else {
      labelEl.textContent = `Mostrando corte único: ${formatShortDate(toDate || snapshots[0])}`;
    }
  }
}

function formatDeltaBadge(val, { decimals = 0, suffix = '' } = {}) {
  const num = Number(val) || 0;
  const cls = num > 0 ? 'delta-pill--pos' : num < 0 ? 'delta-pill--neg' : 'delta-pill--flat';
  const arrow = num > 0 ? '▲' : num < 0 ? '▼' : '•';
  const text =
    decimals > 0 ? `${formatSignedFixed(num, decimals)}${suffix}` : `${formatSignedInt(num)}${suffix}`;
  return `<span class="delta-pill ${cls}"><span aria-hidden="true">${arrow}</span><span>${escapeHtml(text)}</span></span>`;
}

export function renderEvolutionTable(evolutionRows) {
  const table = document.getElementById('evo-delta-table');
  const tbody = table?.querySelector('tbody');
  if (!table || !tbody) return;

  const labels = ['Jugador', 'Rango', 'Δ RP', 'Δ Partidas', 'Δ Wins', 'Δ Daño', 'Δ KDA'];
  labels.forEach((lbl, idx) => table.style.setProperty(`--label-${idx + 1}`, `"${lbl}"`));

  if (!evolutionRows || evolutionRows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="table-empty">Sin datos de evolución para los cortes seleccionados.</td></tr>`;
    return;
  }

  tbody.innerHTML = evolutionRows
    .map((evo) => {
      const rankHtml = evo.rankChanged
        ? `<span class="rank-transition">${escapeHtml(evo.prevRank)} <span aria-hidden="true">→</span> <strong>${escapeHtml(evo.currRank)}</strong></span>`
        : `<span class="rank-stable">${escapeHtml(evo.currRank)}</span>`;

      return `
        <tr>
          <th scope="row">
            <div class="table-player">
              ${renderAvatarHtml(evo.gamertag, { size: 'xs', tier: evo.curr.rankTier })}
              <div>
                <strong>${escapeHtml(evo.nickname)}</strong>
                <span>${escapeHtml(evo.gamertag)}</span>
              </div>
            </div>
          </th>
          <td>${rankHtml}</td>
          <td class="num">${evo.hasComparison ? formatDeltaBadge(evo.deltaRp) : '—'}</td>
          <td class="num">${evo.hasComparison ? formatDeltaBadge(evo.deltaRounds) : '—'}</td>
          <td class="num">${evo.hasComparison ? formatDeltaBadge(evo.deltaWins) : '—'}</td>
          <td class="num">${evo.hasComparison ? formatDeltaBadge(evo.deltaDamage, { decimals: 1 }) : '—'}</td>
          <td class="num">${evo.hasComparison ? formatDeltaBadge(evo.deltaKda, { decimals: 2 }) : '—'}</td>
        </tr>
      `;
    })
    .join('');
}

const mobileCollator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

const MOBILE_SORT_META = {
  rp: { label: 'RP', format: (p) => p.rp.toLocaleString('es-MX') },
  kda: { label: 'KDA', format: (p) => p.kda.toFixed(2) },
  wins: { label: 'Wins', format: (p) => String(p.wins) },
  avgDamage: { label: 'Daño', format: (p) => p.avgDamage.toFixed(1) },
  winPct: { label: 'Win %', format: (p) => `${p.winPct.toFixed(1)}%` },
  rounds: { label: 'Partidas', format: (p) => String(p.rounds) },
  nickname: { label: 'RP', format: (p) => p.rp.toLocaleString('es-MX') },
};

/**
 * Sección 4 (Móvil < 768px): Tarjetas expandibles <details> por jugador con ordenamiento por selector.
 */
export function renderMobileStatsCards(players, sortKey = 'rp', sortDir = 'desc') {
  const container = document.getElementById('mobile-stats-cards');
  if (!container) return;

  const factor = sortDir === 'asc' ? 1 : -1;
  const sorted = players.slice().sort((a, b) => {
    if (sortKey === 'nickname') {
      return factor * mobileCollator.compare(a.nickname, b.nickname);
    }
    const diff = (Number(a[sortKey]) || 0) - (Number(b[sortKey]) || 0);
    return diff !== 0 ? factor * diff : b.rp - a.rp;
  });

  const metricMeta = MOBILE_SORT_META[sortKey] || MOBILE_SORT_META.rp;

  container.innerHTML = sorted
    .map((p, idx) => {
      const meta = TIER_META[p.rankTier] || TIER_META.Unranked;
      const pos = idx + 1;
      return `
        <details class="player-accordion" style="--tier-color: ${meta.color};">
          <summary class="player-accordion-summary">
            <span class="accordion-chevron" aria-hidden="true"></span>
            <span class="accordion-rank" aria-label="Posición ${pos}">${pos}</span>
            ${renderAvatarHtml(p.gamertag, { size: 'sm', tier: p.rankTier })}
            <span class="accordion-identity">
              <strong class="accordion-name">${escapeHtml(p.nickname)}</strong>
              <span class="accordion-sub">
                <span class="accordion-tag">${escapeHtml(p.gamertag)}</span>
                <span class="accordion-tier-pill" style="--tier-color: ${meta.color};">${escapeHtml(p.rank)}</span>
              </span>
            </span>
            <span class="accordion-metric">
              <strong>${escapeHtml(metricMeta.format(p))}</strong>
              <span>${escapeHtml(metricMeta.label)}</span>
            </span>
          </summary>
          <div class="player-accordion-body">
            <dl class="accordion-stats-grid">
              <div><dt>RP</dt><dd>${p.rp.toLocaleString('es-MX')}</dd></div>
              <div><dt>KDA</dt><dd class="is-gold">${p.kda.toFixed(2)}</dd></div>
              <div><dt>Daño prom.</dt><dd>${p.avgDamage.toFixed(1)}</dd></div>
              <div><dt>Wins</dt><dd>${p.wins}</dd></div>
              <div><dt>Win %</dt><dd>${p.winPct.toFixed(1)}%</dd></div>
              <div><dt>Partidas</dt><dd>${p.rounds}</dd></div>
              <div><dt>Kills</dt><dd>${p.kills}</dd></div>
              <div><dt>Deaths</dt><dd>${p.deaths}</dd></div>
              <div><dt>Assists</dt><dd>${p.assists}</dd></div>
            </dl>
            <button type="button" class="btn btn--secondary btn--share accordion-share-btn" data-share-player="${escapeHtml(p.gamertag)}">
              <span aria-hidden="true">📲</span>
              <span>Compartir tarjeta en WhatsApp</span>
            </button>
          </div>
        </details>
      `;
    })
    .join('');
}

/**
 * Sección 5 (Móvil < 768px): Tarjetas expandibles <details> de evolución semanal.
 */
export function renderMobileEvoCards(evolutionRows) {
  const container = document.getElementById('mobile-evo-cards');
  if (!container) return;

  if (!evolutionRows || evolutionRows.length === 0) {
    container.innerHTML = `<p class="chart-empty">Sin datos de evolución para los cortes seleccionados.</p>`;
    return;
  }

  container.innerHTML = evolutionRows
    .map((evo) => {
      const meta = TIER_META[evo.curr.rankTier] || TIER_META.Unranked;
      const rankHtml = evo.rankChanged
        ? `<span class="rank-transition">${escapeHtml(evo.prevRank)} <span aria-hidden="true">→</span> <strong>${escapeHtml(evo.currRank)}</strong></span>`
        : `<span class="rank-stable">${escapeHtml(evo.currRank)}</span>`;

      const rpBadge = evo.hasComparison
        ? formatDeltaBadge(evo.deltaRp)
        : `<span class="delta-pill delta-pill--flat"><span>—</span></span>`;

      return `
        <details class="player-accordion player-accordion--evo" style="--tier-color: ${meta.color};">
          <summary class="player-accordion-summary">
            <span class="accordion-chevron" aria-hidden="true"></span>
            ${renderAvatarHtml(evo.gamertag, { size: 'sm', tier: evo.curr.rankTier })}
            <span class="accordion-identity">
              <strong class="accordion-name">${escapeHtml(evo.nickname)}</strong>
              <span class="accordion-sub">${rankHtml}</span>
            </span>
            <span class="accordion-metric accordion-metric--delta">
              ${rpBadge}
              <span>Δ RP</span>
            </span>
          </summary>
          <div class="player-accordion-body">
            <dl class="accordion-stats-grid accordion-stats-grid--evo">
              <div><dt>Δ Partidas</dt><dd>${evo.hasComparison ? formatDeltaBadge(evo.deltaRounds) : '—'}</dd></div>
              <div><dt>Δ Wins</dt><dd>${evo.hasComparison ? formatDeltaBadge(evo.deltaWins) : '—'}</dd></div>
              <div><dt>Δ Daño</dt><dd>${evo.hasComparison ? formatDeltaBadge(evo.deltaDamage, { decimals: 1 }) : '—'}</dd></div>
              <div><dt>Δ KDA</dt><dd>${evo.hasComparison ? formatDeltaBadge(evo.deltaKda, { decimals: 2 }) : '—'}</dd></div>
              ${
                evo.prev
                  ? `<div><dt>RP (base → actual)</dt><dd>${evo.prev.rp.toLocaleString('es-MX')} → ${evo.curr.rp.toLocaleString('es-MX')}</dd></div>
                     <div><dt>KDA (base → actual)</dt><dd>${evo.prev.kda.toFixed(2)} → ${evo.curr.kda.toFixed(2)}</dd></div>`
                  : ''
              }
            </dl>
          </div>
        </details>
      `;
    })
    .join('');
}

/**
 * Sección 6: Destacados de la semana (tarjetas Airdrop).
 */
export function renderHighlights(cards) {
  const grid = document.getElementById('highlights-grid');
  if (!grid) return;

  if (!cards || cards.length === 0) {
    grid.innerHTML = `<p class="chart-empty panel">Aún no hay premios semanales mayores a 0 para mostrar en este corte.</p>`;
    return;
  }

  grid.innerHTML = cards
    .map((card) => {
      const tierMeta = TIER_META[card.player.rankTier] || TIER_META.Gold;
      return `
        <article class="highlight-card highlight-card--${escapeHtml(card.id)}">
          <div class="highlight-head">
            <span class="highlight-eyebrow">
              ${renderHighlightIcon(card.id)}
              <span>${escapeHtml(card.eyebrow)}</span>
            </span>
            <span class="highlight-chip">${escapeHtml(card.deltaBadge)}</span>
          </div>
          <div class="highlight-player">
            ${renderAvatarHtml(card.player.gamertag, { size: 'md', tier: card.player.rankTier })}
            <div>
              <h3>${escapeHtml(card.player.nickname)}</h3>
              <span>${escapeHtml(card.player.gamertag)}</span>
            </div>
          </div>
          <div class="highlight-stat">
            <strong style="--highlight-accent: ${tierMeta.accent};">${escapeHtml(card.primaryValue)}</strong>
            <span>${escapeHtml(card.primaryLabel)}</span>
          </div>
          <p class="highlight-detail">${escapeHtml(card.detail)}</p>
        </article>
      `;
    })
    .join('');
}
