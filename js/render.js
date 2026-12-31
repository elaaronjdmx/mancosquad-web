/**
 * Renderizado declarativo para MANCOSQUAD 2.0 (5 vistas SPA + Expediente Individual).
 * Todo contenido interpolado pasa por escapeHtml().
 */

import { renderAvatarHtml } from './avatars.js';
import {
  renderDamageKillsScatter,
  renderDeltaChart,
  renderDuelRadarChart,
  renderPersonalHistoryChart,
  renderProgressChart,
} from './charts.js';
import { getRosterInPhotoOrder } from './config.js';
import {
  computePlayerRating,
  computeRankProjection,
  computeSquadSummary,
  formatShortDate,
  formatSignedFixed,
  formatSignedInt,
  TIER_META,
} from './data.js';

const mobileCollator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
const ATTR_KEYS = ['COM', 'DMG', 'SUR', 'SUP', 'WIN', 'RNK'];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDeltaBadge(val, { decimals = 0, suffix = '' } = {}) {
  const num = Number(val) || 0;
  const cls = num > 0 ? 'delta-pill--pos' : num < 0 ? 'delta-pill--neg' : 'delta-pill--flat';
  const arrow = num > 0 ? '▲' : num < 0 ? '▼' : '•';
  const text =
    decimals > 0 ? `${formatSignedFixed(num, decimals)}${suffix}` : `${formatSignedInt(num)}${suffix}`;
  return `<span class="delta-pill ${cls}"><span aria-hidden="true">${arrow}</span><span>${escapeHtml(text)}</span></span>`;
}

/* ==========================================================================
 * Skeletons accesibles (cero flash de datos demo)
 * ========================================================================== */

export function renderSkeletons(active) {
  const containers = [
    document.getElementById('hero-kpis'),
    document.getElementById('hero-squad-showcase'),
    document.getElementById('clan-news-body'),
    document.getElementById('ut-cards-grid'),
  ].filter(Boolean);

  containers.forEach((el) => {
    if (active) {
      el.classList.add('skeleton');
      el.setAttribute('aria-busy', 'true');
      el.setAttribute('inert', '');
      el.setAttribute('aria-hidden', 'true');
    } else {
      el.classList.remove('skeleton');
      el.removeAttribute('aria-busy');
      el.removeAttribute('inert');
      el.removeAttribute('aria-hidden');
    }
  });

  if (!active) return;

  const kpiEl = document.getElementById('hero-kpis');
  if (kpiEl) {
    kpiEl.innerHTML = Array.from({ length: 5 }, () => `
      <div class="kpi-tile">
        <span class="kpi-label">Cargando</span>
        <strong class="kpi-value">0,000</strong>
        <span class="kpi-sub">Consultando datos…</span>
      </div>
    `).join('');
  }

  const squadEl = document.getElementById('hero-squad-showcase');
  if (squadEl) {
    squadEl.innerHTML = getRosterInPhotoOrder()
      .map(
        (m) => `
          <div class="squad-member-chip">
            <span class="avatar avatar--sm"></span>
            <span class="squad-member-nick">${escapeHtml(m.nickname)}</span>
          </div>
        `
      )
      .join('');
  }

  const newsEl = document.getElementById('clan-news-body');
  if (newsEl) {
    newsEl.innerHTML = `
      <p class="news-headline">Preparando el boletín semanal del escuadrón…</p>
      <ul class="news-items-grid">
        <li class="news-item"><p>Cargando resumen del periodo…</p></li>
        <li class="news-item"><p>Verificando cambios de rango…</p></li>
      </ul>
    `;
  }

  const utEl = document.getElementById('ut-cards-grid');
  if (utEl) {
    utEl.innerHTML = Array.from({ length: 4 }, () => `
      <div class="ut-card"><div class="ut-card-inner"><div class="ut-face"><p>Cargando carta…</p></div></div></div>
    `).join('');
  }
}

/* ==========================================================================
 * Vista 1: INICIO (Hero + 7 integrantes + KPIs + NEWS + Podio)
 * ========================================================================== */

export function renderHeroMeta(data, { mvpGamertag = null, statusMode = 'live' } = {}) {
  const seasonEl = document.getElementById('hero-season');
  const updatedEl = document.getElementById('hero-updated');
  const sourceBadge = document.getElementById('source-status-badge');
  const offlineBanner = document.getElementById('offline-banner');
  const offlineText = document.getElementById('offline-banner-text');
  const squadShowcase = document.getElementById('hero-squad-showcase');
  const kpiContainer = document.getElementById('hero-kpis');

  if (seasonEl) {
    seasonEl.textContent = `${data.seasonLabel} • ${data.mode} • Xbox`;
  }
  if (updatedEl) {
    updatedEl.textContent = data.lastUpdated ? data.lastUpdated : 'Sin fecha';
  }

  if (sourceBadge) {
    const modeMap = {
      loading: { cls: 'status-pill status-pill--sync', text: 'Cargando…' },
      syncing: { cls: 'status-pill status-pill--sync', text: 'Actualizando…' },
      live: { cls: 'status-pill status-pill--live', text: 'Conectado en vivo' },
      cached: { cls: 'status-pill status-pill--demo', text: 'Caché local' },
      offline: { cls: 'status-pill status-pill--demo', text: 'Respaldo local' },
    };
    const m = modeMap[statusMode] || (data.isDemoFallback ? modeMap.offline : modeMap.live);
    sourceBadge.className = m.cls;
    sourceBadge.innerHTML = `<span class="status-dot" aria-hidden="true"></span><span>${escapeHtml(m.text)}</span>`;
  }

  if (offlineBanner) {
    const showOffline = Boolean(data.isDemoFallback);
    offlineBanner.hidden = !showOffline;
    if (showOffline && offlineText) {
      const dateStr = data.lastUpdated || 'respaldo local';
      offlineText.textContent = `Sin conexión — mostrando respaldo guardado el ${dateStr}.`;
    }
  }

  if (squadShowcase) {
    const playersByTag = new Map(
      (data.resumenActual || []).map((p) => [p.gamertag.toLowerCase(), p])
    );
    const mvpKey = String(mvpGamertag || '').toLowerCase();
    squadShowcase.innerHTML = getRosterInPhotoOrder()
      .map((member) => {
        const player = playersByTag.get(member.gamertag.toLowerCase());
        const tier = player?.rankTier || 'Silver';
        const tierMeta = TIER_META[tier] || TIER_META.Silver;
        const rating = player ? computePlayerRating(player) : { ovr: 0 };
        const isMvp = mvpKey && member.gamertag.toLowerCase() === mvpKey;
        return `
          <button
            type="button"
            class="squad-member-chip ${isMvp ? 'is-mvp' : ''}"
            style="--tier-color: ${tierMeta.color};"
            data-open-profile="${escapeHtml(member.gamertag)}"
            aria-label="Abrir expediente de ${escapeHtml(member.nickname)} (${rating.ovr} OVR)"
          >
            <span class="squad-member-ovr" aria-hidden="true">${isMvp ? '👑' : ''}${rating.ovr}</span>
            ${renderAvatarHtml(member.gamertag, { size: 'sm', tier })}
            <span class="squad-member-nick">${escapeHtml(member.nickname)}</span>
          </button>
        `;
      })
      .join('');
  }

  if (kpiContainer) {
    const summary = computeSquadSummary(data.resumenActual || []);
    kpiContainer.innerHTML = `
      <div class="kpi-tile">
        <span class="kpi-label">Integrantes</span>
        <strong class="kpi-value" data-count-to="${summary.playerCount}">${summary.playerCount}</strong>
        <span class="kpi-sub">Escuadra fija Xbox</span>
      </div>
      <div class="kpi-tile">
        <span class="kpi-label">RP promedio</span>
        <strong class="kpi-value" data-count-to="${summary.avgRp}" data-count-locale="1">${summary.avgRp.toLocaleString('es-MX')}</strong>
        <span class="kpi-sub">Media del clan</span>
      </div>
      <div class="kpi-tile">
        <span class="kpi-label">KDA global</span>
        <strong class="kpi-value" data-count-to="${summary.squadKda.toFixed(2)}" data-count-decimals="2">${summary.squadKda.toFixed(2)}</strong>
        <span class="kpi-sub">${summary.totalKills}K · ${summary.totalAssists}A · ${summary.totalDeaths}D</span>
      </div>
      <div class="kpi-tile">
        <span class="kpi-label">Wins individuales</span>
        <strong class="kpi-value" data-count-to="${summary.totalWins}">${summary.totalWins}</strong>
        <span class="kpi-sub">Suma acumulada · ${summary.squadWinPct.toFixed(1)}% prom.</span>
      </div>
      <div class="kpi-tile">
        <span class="kpi-label">Daño prom.</span>
        <strong class="kpi-value" data-count-to="${summary.avgDamage.toFixed(1)}" data-count-decimals="1">${summary.avgDamage.toFixed(1)}</strong>
        <span class="kpi-sub">Ponderado por partida</span>
      </div>
    `;
  }
}

export function renderClanNews(news) {
  const badge = document.getElementById('news-period-badge');
  const body = document.getElementById('clan-news-body');
  const compact = document.getElementById('premios-news-summary');
  if (!news) return;

  if (badge) badge.textContent = news.periodLabel || 'Temporada actual';

  const html = `
    <p class="news-headline">${escapeHtml(news.headline)}</p>
    <ul class="news-items-grid">
      ${(news.items || [])
        .map(
          (item) => `
            <li class="news-item">
              <span class="news-item-emoji" aria-hidden="true">${escapeHtml(item.emoji)}</span>
              <span><strong>${escapeHtml(item.category)}:</strong> ${escapeHtml(item.text)}</span>
            </li>
          `
        )
        .join('')}
    </ul>
  `;

  if (body) body.innerHTML = html;
  if (compact) compact.innerHTML = html;
}

const PODIUM_METRICS = {
  kda: {
    key: 'kda',
    unit: 'KDA',
    format: (p) => p.kda.toFixed(2),
    sub: (p) => `${p.kills}K / ${p.assists}A / ${p.deaths}D`,
  },
  wins: {
    key: 'wins',
    unit: 'Wins',
    format: (p) => String(p.wins),
    sub: (p) => `${p.winPct.toFixed(1)}% · ${p.rounds} partidas`,
  },
  avgDamage: {
    key: 'avgDamage',
    unit: 'Daño',
    format: (p) => p.avgDamage.toFixed(1),
    sub: (p) => `${p.kills} kills · ${p.rounds} partidas`,
  },
  rp: {
    key: 'rp',
    unit: 'RP',
    format: (p) => p.rp.toLocaleString('es-MX'),
    sub: (p) => `${p.rank} · ${p.kda.toFixed(2)} KDA`,
  },
};

export function renderRankings(players, metricKey = 'kda') {
  const podiumEl = document.getElementById('podium-stage');
  const restEl = document.getElementById('podium-rest-list');
  if (!podiumEl || !restEl) return;

  const metric = PODIUM_METRICS[metricKey] || PODIUM_METRICS.kda;
  const sorted = (players || [])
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
            <span class="podium-medal" aria-hidden="true">${pos === 1 ? `
              <svg class="champ-crown" viewBox="0 0 80 54">
                <path fill="#ffbd25" stroke="#fff0ad" stroke-width="2" d="M12 40 5 10 25 25 40 5 55 25 75 10 68 40Z"/>
                <path fill="#ffed93" d="M5 10 25 25 12 40ZM40 5 49 40H31ZM75 10 68 40 55 25Z"/>
                <path fill="#c34320" d="M40 21 46 29 40 37 34 29Z"/>
                <rect x="12" y="44" width="56" height="6" rx="3" fill="#ffd150"/>
                <g fill="#fff3b8"><circle cx="5" cy="10" r="4"/><circle cx="40" cy="5" r="4"/><circle cx="75" cy="10" r="4"/></g>
              </svg>` : medal}</span>
            <span class="podium-pos-label">#${pos}</span>
            ${renderAvatarHtml(player.gamertag, { size: pos === 1 ? 'lg' : 'md', tier: player.rankTier, clickable: true })}
            <h3 class="podium-name">
              <button type="button" class="player-link-btn" data-open-profile="${escapeHtml(player.gamertag)}">${escapeHtml(player.nickname)}</button>
            </h3>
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
          ${renderAvatarHtml(p.gamertag, { size: 'sm', tier: p.rankTier, clickable: true })}
          <div class="rank-info">
            <div class="rank-names">
              <button type="button" class="player-link-btn" data-open-profile="${escapeHtml(p.gamertag)}">${escapeHtml(p.nickname)}</button>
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

/* ==========================================================================
 * Vista 2: CARTAS ULTIMATE TEAM
 * ========================================================================== */

export function renderUltimateCards(
  players,
  evolutionRows = [],
  { sortKey = 'ovr', tierFilter = 'all', mvpGamertag = null } = {}
) {
  const grid = document.getElementById('ut-cards-grid');
  if (!grid) return;

  const evoByTag = new Map((evolutionRows || []).map((e) => [e.gamertag.toLowerCase(), e]));
  const mvpKey = String(mvpGamertag || '').toLowerCase();

  let list = (players || []).map((p) => ({
    player: p,
    rating: computePlayerRating(p),
    evo: evoByTag.get(p.gamertag.toLowerCase()) || null,
  }));

  if (tierFilter && tierFilter !== 'all') {
    list = list.filter((x) => x.player.rankTier === tierFilter);
  }

  list.sort((a, b) => {
    if (sortKey === 'photo') return a.player.photoIndex - b.player.photoIndex;
    if (sortKey === 'rp') return b.player.rp - a.player.rp;
    if (sortKey === 'kda') return b.player.kda - a.player.kda || b.player.rp - a.player.rp;
    return b.rating.ovr - a.rating.ovr || b.player.rp - a.player.rp;
  });

  if (list.length === 0) {
    grid.innerHTML = `<p class="chart-empty tac-panel">No hay integrantes en la división ${escapeHtml(tierFilter)} actualmente.</p>`;
    return;
  }

  grid.innerHTML = list
    .map(({ player: p, rating, evo }) => {
      const cat = rating.category;
      const tierMeta = TIER_META[p.rankTier] || TIER_META.Silver;
      const isMvp = mvpKey && p.gamertag.toLowerCase() === mvpKey;
      const weeklyBadge =
        evo && evo.hasComparison
          ? `<span class="card-back-delta">${formatSignedInt(evo.deltaRp)} RP · ${formatSignedFixed(evo.deltaKda, 2)} KDA</span>`
          : '';
      const attrsHtml = ATTR_KEYS.map(
        (k) => `<div class="ut-attr"><b>${rating.attrs[k]}</b><span>${k}</span></div>`
      ).join('');

      return `
        <article class="ut-card ut-card--${cat.id} ${isMvp ? 'is-mvp' : ''}" style="--rank-edge: ${tierMeta.color}; --rank-light: ${tierMeta.accent}" data-card-gamertag="${escapeHtml(p.gamertag)}">
          <div class="ut-card-inner">
            <button
              type="button"
              class="ut-face ut-front"
              data-flip-card
              aria-pressed="false"
              aria-label="Voltear carta Ultimate Team de ${escapeHtml(p.nickname)}, ${rating.ovr} OVR"
            >
              ${isMvp ? '<span class="ut-mvp-ribbon">👑 MVP DEL PERIODO</span>' : ''}
              <div class="ut-top">
                <div class="ut-ovr-box">
                  <span class="ut-ovr-num">${rating.ovr}</span>
                  <span class="ut-ovr-lbl">OVR</span>
                </div>
                <div class="ut-meta-right">
                  <span class="ut-cat-pill">${escapeHtml(cat.emoji)} ${escapeHtml(cat.label)}</span>
                  <span class="tier-sub-badge" style="color:${tierMeta.accent};border-color:${tierMeta.color};">${escapeHtml(p.rank)}</span>
                </div>
              </div>
              <span class="foil-glint" aria-hidden="true"></span>
              <div class="ut-avatar-wrap">
                ${renderAvatarHtml(p.gamertag, { size: 'lg', tier: p.rankTier })}
              </div>
              <strong class="ut-name">${escapeHtml(p.nickname)}</strong>
              <span class="ut-gamertag">${escapeHtml(p.gamertag)}</span>
              <span class="edition-label"></span>
              <div class="ut-attrs-grid">${attrsHtml}</div>
              <span class="ut-flip-hint">Toca para voltear ↻</span>
            </button>

            <div class="ut-face ut-back" aria-hidden="true" inert>
              <div class="card-top-row">
                <strong>${escapeHtml(p.nickname)}</strong>
                <span class="ut-cat-pill">${rating.ovr} OVR</span>
              </div>
              <dl class="card-back-grid">
                <div><dt>RP</dt><dd>${p.rp.toLocaleString('es-MX')}</dd></div>
                <div><dt>KDA</dt><dd>${p.kda.toFixed(2)}</dd></div>
                <div><dt>Win %</dt><dd>${p.winPct.toFixed(1)}%</dd></div>
                <div><dt>Partidas</dt><dd>${p.rounds}</dd></div>
                <div><dt>Kills</dt><dd>${p.kills}</dd></div>
                <div><dt>Deaths</dt><dd>${p.deaths}</dd></div>
                <div><dt>Assists</dt><dd>${p.assists}</dd></div>
                <div><dt>Daño</dt><dd>${p.avgDamage.toFixed(1)}</dd></div>
              </dl>
              ${weeklyBadge}
              <div class="ut-back-actions">
                <button type="button" class="btn btn--primary btn--sm" data-open-profile="${escapeHtml(p.gamertag)}">
                  🪪 Ver expediente
                </button>
                <div class="card-back-actions">
                  <button type="button" class="btn btn--secondary btn--share" data-share-player="${escapeHtml(p.gamertag)}">
                    <span aria-hidden="true">📲</span><span>PNG</span>
                  </button>
                  <button type="button" class="btn btn--ghost btn--flip-back" data-flip-card>Volver ↻</button>
                </div>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

/* ==========================================================================
 * Vista 3: DUELO 1 VS 1 AVANZADO
 * ========================================================================== */

export function renderDuelControls(players, tagA, tagB) {
  const selectA = document.getElementById('duel-player-a');
  const selectB = document.getElementById('duel-player-b');
  if (!selectA || !selectB) return;

  const sorted = (players || []).slice().sort((a, b) => b.rp - a.rp);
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

export function renderDuelComparison(analysis, commentary) {
  const arena = document.getElementById('duel-arena');
  if (!arena || !analysis) return;

  const { playerA: a, playerB: b, ratingA, ratingB, stats, scoreA, scoreB, pctA, pctB, winner } = analysis;
  const metaA = TIER_META[a.rankTier] || TIER_META.Silver;
  const metaB = TIER_META[b.rankTier] || TIER_META.Silver;

  const rowsHtml = stats
    .map((s) => {
      const max = Math.max(0.01, s.va, s.vb);
      const barA = Math.max(s.va > 0 ? 6 : 0, (s.va / max) * 100);
      const barB = Math.max(s.vb > 0 ? 6 : 0, (s.vb / max) * 100);
      const winA = s.va > s.vb;
      const winB = s.vb > s.va;
      return `
        <div class="duel-stat-row">
          <div class="duel-side duel-side--a ${winA ? 'is-winner' : ''}">
            <span class="duel-val">${winA ? '<span aria-hidden="true">★</span> ' : ''}${escapeHtml(s.fmt(s.va))}</span>
            <div class="duel-track"><span style="inline-size: ${barA.toFixed(1)}%;"></span></div>
          </div>
          <span class="duel-stat-label">${escapeHtml(s.label)}</span>
          <div class="duel-side duel-side--b ${winB ? 'is-winner' : ''}">
            <div class="duel-track"><span style="inline-size: ${barB.toFixed(1)}%;"></span></div>
            <span class="duel-val">${escapeHtml(s.fmt(s.vb))}${winB ? ' <span aria-hidden="true">★</span>' : ''}</span>
          </div>
        </div>
      `;
    })
    .join('');

  arena.innerHTML = `
    <div class="duel-split-header">
      <div class="duel-fighter duel-fighter--a ${winner === 'a' ? 'is-winner' : ''}">
        ${winner === 'a' ? '<span class="duel-crown" aria-label="Ganador">👑</span>' : ''}
        ${renderAvatarHtml(a.gamertag, { size: 'lg', tier: a.rankTier, clickable: true })}
        <button type="button" class="player-link-btn" data-open-profile="${escapeHtml(a.gamertag)}"><strong>${escapeHtml(a.nickname)}</strong></button>
        <span class="accordion-tier-pill" style="--tier-color: ${metaA.color};">${escapeHtml(a.rank)} · ${ratingA.ovr} OVR</span>
      </div>
      <div class="duel-scoreboard" aria-label="Marcador ${scoreA} contra ${scoreB}">
        <span class="duel-score ${winner === 'a' ? 'is-leading' : ''}">${scoreA}</span>
        <span class="duel-vs-badge">VS</span>
        <span class="duel-score ${winner === 'b' ? 'is-leading' : ''}">${scoreB}</span>
      </div>
      <div class="duel-fighter duel-fighter--b ${winner === 'b' ? 'is-winner' : ''}">
        ${winner === 'b' ? '<span class="duel-crown" aria-label="Ganador">👑</span>' : ''}
        ${renderAvatarHtml(b.gamertag, { size: 'lg', tier: b.rankTier, clickable: true })}
        <button type="button" class="player-link-btn" data-open-profile="${escapeHtml(b.gamertag)}"><strong>${escapeHtml(b.nickname)}</strong></button>
        <span class="accordion-tier-pill" style="--tier-color: ${metaB.color};">${escapeHtml(b.rank)} · ${ratingB.ovr} OVR</span>
      </div>
    </div>

    <div class="duel-superiority" aria-label="Superioridad ponderada: ${pctA}% vs ${pctB}%">
      <div class="duel-superiority-labels">
        <span style="color:#fda4af;">${escapeHtml(a.nickname)} ${pctA}%</span>
        <span>Superioridad</span>
        <span style="color:#7dd3fc;">${pctB}% ${escapeHtml(b.nickname)}</span>
      </div>
      <div class="duel-sup-track">
        <span class="duel-sup-fill--a" style="inline-size: ${pctA}%;"></span>
        <span class="duel-sup-fill--b" style="inline-size: ${pctB}%;"></span>
      </div>
    </div>

    <div class="duel-body-grid">
      <div class="duel-radar-box" id="duel-radar-container"></div>
      <div class="duel-bars">${rowsHtml}</div>
    </div>

    ${
      commentary
        ? `
      <aside class="duel-commentary">
        <h3>🎙️ ${escapeHtml(commentary.headline)}</h3>
        <p>${escapeHtml(commentary.body)}</p>
      </aside>
    `
        : ''
    }
  `;

  const radarContainer = arena.querySelector('#duel-radar-container');
  renderDuelRadarChart(radarContainer, { playerA: a, playerB: b, ratingA, ratingB });
}

export function renderDuelHistory(entries, players) {
  const container = document.getElementById('duel-history-list');
  if (!container) return;
  if (!entries || entries.length === 0) {
    container.innerHTML = `<p class="chart-empty">Aún no hay duelos guardados. Cambia jugadores o pulsa Aleatorio.</p>`;
    return;
  }

  const nickOf = (tag) => {
    const found = (players || []).find((p) => p.gamertag.toLowerCase() === String(tag || '').toLowerCase());
    return found ? found.nickname : tag;
  };

  container.innerHTML = entries
    .map((e) => {
      const pctA = Math.max(0, Math.min(100, Math.round(Number(e?.pctA) || 0)));
      const pctB = Math.max(0, Math.min(100, Math.round(Number(e?.pctB) || 0)));
      const scoreA = Math.max(0, Math.round(Number(e?.scoreA) || 0));
      const scoreB = Math.max(0, Math.round(Number(e?.scoreB) || 0));
      const tagA = String(e?.a || '');
      const tagB = String(e?.b || '');
      return `
        <button
          type="button"
          class="duel-history-chip"
          data-duel-history-load="${escapeHtml(tagA)}|${escapeHtml(tagB)}"
        >
          ${escapeHtml(nickOf(tagA))} ${pctA}% vs ${pctB}% ${escapeHtml(nickOf(tagB))} (${scoreA}-${scoreB})
        </button>
      `;
    })
    .join('');
}

/* ==========================================================================
 * Vista 4: ESTADÍSTICAS (Tabla + Proyección RP / Carry / Evolución consolidada)
 * ========================================================================== */

const MOBILE_SORT_META = {
  rp: { label: 'RP', format: (p) => p.rp.toLocaleString('es-MX') },
  kda: { label: 'KDA', format: (p) => p.kda.toFixed(2) },
  wins: { label: 'Wins', format: (p) => String(p.wins) },
  avgDamage: { label: 'Daño', format: (p) => p.avgDamage.toFixed(1) },
  winPct: { label: 'Win %', format: (p) => `${p.winPct.toFixed(1)}%` },
  rounds: { label: 'Partidas', format: (p) => String(p.rounds) },
  nickname: { label: 'RP', format: (p) => p.rp.toLocaleString('es-MX') },
};

export function renderStatsTableAndProjection(
  players,
  evolutionRows = [],
  { mobileSortKey = 'rp', mobileSortDir = 'desc' } = {}
) {
  // Desktop table
  const table = document.getElementById('full-stats-table');
  const tbody = table?.querySelector('tbody');
  if (table && tbody) {
    const sorted = (players || []).slice().sort((a, b) => b.rp - a.rp || b.kda - a.kda);
    tbody.innerHTML = sorted
      .map((p) => {
        const meta = TIER_META[p.rankTier] || TIER_META.Unranked;
        const rankSortValue = (10 - p.rankOrder) * 100000 + p.rp;
        return `
          <tr data-gamertag="${escapeHtml(p.gamertag)}">
            <th scope="row" data-value="${escapeHtml(p.nickname)}">
              <div class="table-player">
                ${renderAvatarHtml(p.gamertag, { size: 'xs', tier: p.rankTier, clickable: true })}
                <div>
                  <button type="button" class="player-link-btn" data-open-profile="${escapeHtml(p.gamertag)}">${escapeHtml(p.nickname)}</button>
                  <span>${escapeHtml(p.gamertag)}</span>
                </div>
              </div>
            </th>
            <td data-value="${rankSortValue}">
              <span class="rank-chip" style="--tier-color: ${meta.color};"><span class="rank-chip-dot" aria-hidden="true"></span><span>${escapeHtml(p.rank)}</span></span>
            </td>
            <td class="num" data-value="${p.rp}">${p.rp.toLocaleString('es-MX')}</td>
            <td class="num" data-value="${p.rounds}">${p.rounds}</td>
            <td class="num" data-value="${p.kills}">${p.kills}</td>
            <td class="num" data-value="${p.deaths}">${p.deaths}</td>
            <td class="num" data-value="${p.assists}">${p.assists}</td>
            <td class="num" data-value="${p.wins}">${p.wins}</td>
            <td class="num" data-value="${p.winPct}">${p.winPct.toFixed(1)}%</td>
            <td class="num" data-value="${p.avgDamage}">${p.avgDamage.toFixed(1)}</td>
            <td class="num kda-cell" data-value="${p.kda}"><strong>${p.kda.toFixed(2)}</strong></td>
          </tr>
        `;
      })
      .join('');
    for (const th of table.tHead?.rows[0]?.cells || []) th.removeAttribute('aria-sort');
    table.querySelector('th[data-col="rp"]')?.setAttribute('aria-sort', 'descending');
  }

  // Mobile accordions
  const mobileWrap = document.getElementById('mobile-stats-cards');
  if (mobileWrap) {
    const factor = mobileSortDir === 'asc' ? 1 : -1;
    const sorted = (players || []).slice().sort((a, b) => {
      if (mobileSortKey === 'nickname') return factor * mobileCollator.compare(a.nickname, b.nickname);
      const diff = (Number(a[mobileSortKey]) || 0) - (Number(b[mobileSortKey]) || 0);
      return diff !== 0 ? factor * diff : b.rp - a.rp;
    });
    const mMeta = MOBILE_SORT_META[mobileSortKey] || MOBILE_SORT_META.rp;

    mobileWrap.innerHTML = sorted
      .map((p, idx) => {
        const meta = TIER_META[p.rankTier] || TIER_META.Unranked;
        return `
          <details class="player-accordion" style="--tier-color: ${meta.color};">
            <summary class="player-accordion-summary">
              <span class="accordion-chevron" aria-hidden="true"></span>
              <span class="accordion-rank">${idx + 1}</span>
              ${renderAvatarHtml(p.gamertag, { size: 'sm', tier: p.rankTier })}
              <span class="accordion-identity">
                <strong class="accordion-name">${escapeHtml(p.nickname)}</strong>
                <span class="accordion-sub">
                  <span class="accordion-tag">${escapeHtml(p.gamertag)}</span>
                  <span class="accordion-tier-pill" style="--tier-color: ${meta.color};">${escapeHtml(p.rank)}</span>
                </span>
              </span>
              <span class="accordion-metric">
                <strong>${escapeHtml(mMeta.format(p))}</strong>
                <span>${escapeHtml(mMeta.label)}</span>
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
              <div class="card-back-actions">
                <button type="button" class="btn btn--primary btn--sm" data-open-profile="${escapeHtml(p.gamertag)}">🪪 Expediente</button>
                <button type="button" class="btn btn--secondary btn--share" data-share-player="${escapeHtml(p.gamertag)}">📲 PNG</button>
              </div>
            </div>
          </details>
        `;
      })
      .join('');
  }

  // RP Ladder projection
  const projGrid = document.getElementById('rank-projection-grid');
  if (projGrid) {
    const evoMap = new Map((evolutionRows || []).map((e) => [e.gamertag.toLowerCase(), e]));
    projGrid.innerHTML = (players || [])
      .slice()
      .sort((a, b) => b.rp - a.rp)
      .map((p) => {
        const evo = evoMap.get(p.gamertag.toLowerCase());
        const proj = computeRankProjection(p.rp, evo?.hasComparison ? evo.deltaRp : 0);
        const meta = TIER_META[p.rankTier] || TIER_META.Silver;
        return `
          <article class="proj-card" style="--tier-color: ${meta.color};">
            <div class="proj-head">
              ${renderAvatarHtml(p.gamertag, { size: 'xs', tier: p.rankTier, clickable: true })}
              <div>
                <button type="button" class="player-link-btn" data-open-profile="${escapeHtml(p.gamertag)}">${escapeHtml(p.nickname)}</button>
                <div class="delta-rank-pill">${escapeHtml(p.rank)} · ${p.rp.toLocaleString('es-MX')} RP</div>
              </div>
            </div>
            <div class="proj-track" aria-hidden="true"><span class="proj-fill" style="inline-size: ${proj.subTierProgressPct}%;"></span></div>
            <div class="proj-meta">
              ${
                proj.isMaster
                  ? `<span>👑 Master alcanzado</span><span>100%</span>`
                  : proj.nextSubTier === proj.nextMainTier
                    ? `<span>→ Ascenso a ${escapeHtml(proj.nextMainTier)}: <strong>${proj.rpToNextSubTier} RP</strong></span><span>${proj.subTierProgressPct}%</span>`
                    : `<span>→ ${escapeHtml(proj.nextSubTier)}: <strong>${proj.rpToNextSubTier} RP</strong></span><span>${escapeHtml(proj.nextMainTier)}: ${proj.rpToNextMainTier}</span>`
              }
            </div>
            ${
              proj.estimatedCuts
                ? `<span class="delta-rank-pill">Ritmo actual: ~${proj.estimatedCuts} ${proj.estimatedCuts === 1 ? 'periodo' : 'periodos'} a ${escapeHtml(proj.nextSubTier)}</span>`
                : ''
            }
          </article>
        `;
      })
      .join('');
  }
}

export function renderCarrySection(carryRows, avgDamage, avgKpr) {
  const listEl = document.getElementById('carry-ranking-list');
  const scatterEl = document.getElementById('scatter-chart-container');

  if (listEl) {
    listEl.innerHTML = (carryRows || [])
      .map((row, idx) => {
        const p = row.player;
        const meta = TIER_META[p.rankTier] || TIER_META.Silver;
        return `
          <article class="carry-row">
            <span class="carry-pos">#${idx + 1}</span>
            ${renderAvatarHtml(p.gamertag, { size: 'sm', tier: p.rankTier, clickable: true })}
            <div>
              <button type="button" class="player-link-btn" data-open-profile="${escapeHtml(p.gamertag)}">${escapeHtml(p.nickname)}</button>
              <div class="delta-rank-pill">${escapeHtml(p.rank)} · ${p.avgDamage.toFixed(1)} dmg · ${row.kpr.toFixed(2)} K/p</div>
              <div class="carry-bar-track" aria-hidden="true"><span class="carry-bar-fill" style="inline-size:${row.carryIndex}%;"></span></div>
            </div>
            <div class="carry-score-col">
              <strong>${row.carryIndex}</strong>
              <span>${row.contributionPct.toFixed(1)}% aporte</span>
            </div>
          </article>
        `;
      })
      .join('');
  }

  if (scatterEl) {
    renderDamageKillsScatter(scatterEl, {
      players: (carryRows || []).map((r) => ({ ...r.player, kpr: r.kpr })),
      avgDamage,
      avgKpr,
    });
  }
}

export function renderEvolutionConsolidated(
  data,
  evolutionRows,
  { preset = '7d', fromDate = '', toDate = '', metricKey = 'rp', hiddenPlayers = new Set() } = {}
) {
  const fromSelect = document.getElementById('evo-from-select');
  const toSelect = document.getElementById('evo-to-select');
  const summaryEl = document.getElementById('evo-range-summary');
  const progressCard = document.getElementById('progress-chart-card');
  const progressContainer = document.getElementById('progress-chart-container');
  const deltaContainer = document.getElementById('delta-chart-container');
  const evoTableBody = document.querySelector('#evo-delta-table tbody');
  const layout = document.getElementById('charts-layout');

  const snaps = data?.snapshots || [];
  if (fromSelect && toSelect) {
    const opts = (sel) =>
      snaps
        .map(
          (d) =>
            `<option value="${escapeHtml(d)}" ${d === sel ? 'selected' : ''}>${escapeHtml(d)} (${escapeHtml(formatShortDate(d))})</option>`
        )
        .join('');
    fromSelect.innerHTML = snaps.length ? opts(fromDate) : `<option value="">Sin cortes</option>`;
    toSelect.innerHTML = snaps.length ? opts(toDate) : `<option value="">Sin cortes</option>`;
    fromSelect.disabled = snaps.length < 2;
    toSelect.disabled = snaps.length < 2;
  }

  document.querySelectorAll('[data-period-preset]').forEach((btn) => {
    const active = btn.dataset.periodPreset === preset;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  if (summaryEl) {
    summaryEl.textContent =
      snaps.length >= 2 && fromDate && toDate && fromDate !== toDate
        ? `Comparando ${formatShortDate(fromDate)} → ${formatShortDate(toDate)}`
        : `Corte único: ${formatShortDate(toDate || snaps[0] || '')}`;
  }

  const showLine = snaps.length >= 3;
  if (progressCard) progressCard.hidden = !showLine;
  if (layout) layout.classList.toggle('charts-layout--single', !showLine);

  if (showLine && progressContainer) {
    renderProgressChart(progressContainer, {
      history: data.historialSemanal,
      snapshots: snaps,
      metricKey,
      hiddenSet: hiddenPlayers,
    });
  }

  if (deltaContainer) {
    renderDeltaChart(deltaContainer, { evolutionRows, metricKey });
  }

  if (evoTableBody) {
    if (!evolutionRows || evolutionRows.length === 0) {
      evoTableBody.innerHTML = `<tr><td colspan="7" class="table-empty">Sin datos para los cortes seleccionados.</td></tr>`;
    } else {
      evoTableBody.innerHTML = evolutionRows
        .map((evo) => {
          const rankHtml = evo.rankChanged
            ? `<span class="rank-transition">${escapeHtml(evo.prevRank)} → <strong>${escapeHtml(evo.currRank)}</strong></span>`
            : `<span class="rank-stable">${escapeHtml(evo.currRank)}</span>`;
          return `
            <tr>
              <th scope="row">
                <button type="button" class="player-link-btn" data-open-profile="${escapeHtml(evo.gamertag)}">${escapeHtml(evo.nickname)}</button>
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
  }
}

/* ==========================================================================
 * Vista 5: PREMIOS (Botín Destacado + 13 premios filtrables)
 * ========================================================================== */

function renderAwardCard(award) {
  const tierMeta = TIER_META[award.player.rankTier] || TIER_META.Gold;
  const cls = [
    'award-tile',
    award.group === 'roast' ? 'award-tile--roast' : '',
    award.id === 'mvp' ? 'award-tile--mvp' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `
    <article class="${cls}">
      <div class="award-tile-top">
        <span>${escapeHtml(award.emoji)} ${escapeHtml(award.title)}</span>
        <span class="delta-rank-pill">${escapeHtml(award.deltaBadge)}</span>
      </div>
      <div class="award-tile-player">
        ${renderAvatarHtml(award.player.gamertag, { size: 'sm', tier: award.player.rankTier, clickable: true })}
        <div>
          <button type="button" class="player-link-btn" data-open-profile="${escapeHtml(award.player.gamertag)}">${escapeHtml(award.player.nickname)}</button>
          <div class="delta-rank-pill" style="color:${tierMeta.accent};">${escapeHtml(award.player.rank)}</div>
        </div>
      </div>
      <strong class="award-tile-val">${escapeHtml(award.primaryValue)}</strong>
      <p class="award-tile-detail"><strong>${escapeHtml(award.primaryLabel)}:</strong> ${escapeHtml(award.detail)}</p>
    </article>
  `;
}

export function renderAwardsView(awards, { airdropOpened = false, filter = 'all' } = {}) {
  const stage = document.getElementById('airdrop-crate-stage');
  const revealed = document.getElementById('airdrop-revealed');
  const featuredGrid = document.getElementById('highlights-grid');
  const boardGrid = document.getElementById('awards-board-grid');

  if (stage) stage.hidden = airdropOpened;
  if (revealed) revealed.hidden = !airdropOpened;

  document.querySelectorAll('[data-award-filter]').forEach((btn) => {
    const active = btn.dataset.awardFilter === filter;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  if (featuredGrid) {
    const feat = awards?.featured || [];
    featuredGrid.innerHTML =
      feat.length > 0
        ? feat.map(renderAwardCard).join('')
        : `<p class="chart-empty tac-panel">Sin premios destacados en este periodo.</p>`;
  }

  if (boardGrid) {
    const pool =
      filter === 'competitive'
        ? awards?.competitive || []
        : filter === 'roast'
          ? awards?.roast || []
          : awards?.all || [];
    boardGrid.innerHTML =
      pool.length > 0
        ? pool.map(renderAwardCard).join('')
        : `<p class="chart-empty tac-panel">Sin candidatos válidos para esta categoría.</p>`;
  }
}

/* ==========================================================================
 * Vista 6: EXPEDIENTE INDIVIDUAL (#jugador/<gamertag>)
 * ========================================================================== */

export function renderPlayerDossier(profile, allPlayers, { metricKey = 'rp', isMvp = false } = {}) {
  const quick = document.getElementById('dossier-quick-switch');
  const body = document.getElementById('dossier-content');
  if (!body || !profile) return;

  const {
    player: p,
    rating,
    projection,
    clanRanks,
    historySeries,
    teamAvgSeries,
    bestCut,
    records,
    rankTimeline,
    vsTeamAvg,
    medals,
  } = profile;
  const tierMeta = TIER_META[p.rankTier] || TIER_META.Silver;

  if (quick) {
    quick.innerHTML = getRosterInPhotoOrder()
      .map((m) => {
        const active = m.gamertag.toLowerCase() === p.gamertag.toLowerCase();
        return `
          <button
            type="button"
            class="filter-chip ${active ? 'is-active' : ''}"
            data-open-profile="${escapeHtml(m.gamertag)}"
            aria-current="${active ? 'page' : 'false'}"
          >
            ${escapeHtml(m.nickname)}
          </button>
        `;
      })
      .join('');
  }

  const kpr = p.rounds > 0 ? (p.kills / p.rounds).toFixed(2) : '0.00';
  const apr = p.rounds > 0 ? (p.assists / p.rounds).toFixed(2) : '0.00';

  body.innerHTML = `
    <div class="dossier-grid">
      <section class="tac-panel dossier-hero" style="--tier-color:${tierMeta.color};">
        ${renderAvatarHtml(p.gamertag, { size: 'xl', tier: p.rankTier })}
        <div class="dossier-identity">
          <div class="hero-badges">
            <span class="ut-cat-pill">${escapeHtml(rating.category.emoji)} ${escapeHtml(rating.category.label)} · ${rating.ovr} OVR</span>
            <span class="tier-sub-badge" style="color:${tierMeta.accent};border-color:${tierMeta.color};">${escapeHtml(p.rank)}</span>
            ${isMvp ? '<span class="news-period-badge">👑 MVP del periodo</span>' : ''}
          </div>
          <h1 data-view-heading tabindex="-1">${escapeHtml(p.nickname)}</h1>
          <p class="hero-motto">${escapeHtml(p.gamertag)} · ${p.rp.toLocaleString('es-MX')} RP · ${
            projection.isMaster
              ? 'Master alcanzado'
              : `${projection.rpToNextSubTier} RP para ${escapeHtml(projection.nextSubTier)}`
          }</p>
        </div>
        <div class="dossier-actions">
          <button type="button" class="btn btn--primary btn--sm" data-share-player="${escapeHtml(p.gamertag)}">📲 Descargar ficha PNG</button>
          <button type="button" class="btn btn--secondary btn--sm" data-challenge-duel="${escapeHtml(p.gamertag)}">⚔️ Retar en Duelo 1v1</button>
        </div>
      </section>

      <section class="tac-panel">
        <div class="dossier-attrs">
          ${ATTR_KEYS.map((k) => `<div class="dossier-attr-pill"><strong>${rating.attrs[k]}</strong><span>${k}</span></div>`).join('')}
        </div>
      </section>

      <section class="tac-panel">
        <div class="section-header section-header--compact">
          <h2>Ficha completa de temporada</h2>
        </div>
        <div class="dossier-stats-grid">
          <div class="dossier-stat-box"><span>Rango</span><strong>${escapeHtml(p.rank)}</strong></div>
          <div class="dossier-stat-box"><span>RP</span><strong>${p.rp.toLocaleString('es-MX')}</strong></div>
          <div class="dossier-stat-box"><span>KDA</span><strong>${p.kda.toFixed(2)}</strong></div>
          <div class="dossier-stat-box"><span>Wins</span><strong>${p.wins}</strong></div>
          <div class="dossier-stat-box"><span>Daño prom.</span><strong>${p.avgDamage.toFixed(1)}</strong></div>
          <div class="dossier-stat-box"><span>Kills</span><strong>${p.kills}</strong></div>
          <div class="dossier-stat-box"><span>Assists</span><strong>${p.assists}</strong></div>
          <div class="dossier-stat-box"><span>Deaths</span><strong>${p.deaths}</strong></div>
          <div class="dossier-stat-box"><span>Win Rate</span><strong>${p.winPct.toFixed(1)}%</strong></div>
          <div class="dossier-stat-box"><span>Partidas</span><strong>${p.rounds}</strong></div>
          <div class="dossier-stat-box"><span>Kills / p.</span><strong>${kpr}</strong></div>
          <div class="dossier-stat-box"><span>Assists / p.</span><strong>${apr}</strong></div>
        </div>
      </section>

      <section class="tac-panel">
        <div class="section-header section-header--compact">
          <div>
            <p class="section-eyebrow">Comparado contra el promedio del equipo</p>
            <h2>Gráfica histórica personal</h2>
          </div>
          <div class="metric-tabs" role="group" aria-label="Métrica personal">
            ${[
              ['rp', 'RP'],
              ['kda', 'KDA'],
              ['avgDamage', 'Daño'],
              ['wins', 'Wins'],
            ]
              .map(
                ([k, lbl]) =>
                  `<button type="button" class="metric-tab ${metricKey === k ? 'is-active' : ''}" data-profile-metric="${k}" aria-pressed="${metricKey === k}">${lbl}</button>`
              )
              .join('')}
          </div>
        </div>
        <div id="dossier-history-chart"></div>
      </section>

      <div class="dossier-two-col">
        <section class="tac-panel">
          <h2>Mejor corte de la temporada</h2>
          ${
            bestCut
              ? `
            <p class="news-headline">${escapeHtml(formatShortDate(bestCut.fromDate))} → ${escapeHtml(formatShortDate(bestCut.toDate))}</p>
            <div class="dossier-stats-grid">
              <div class="dossier-stat-box"><span>Δ RP</span><strong>${formatSignedInt(bestCut.deltaRp)}</strong></div>
              <div class="dossier-stat-box"><span>Δ Wins</span><strong>${formatSignedInt(bestCut.deltaWins)}</strong></div>
              <div class="dossier-stat-box"><span>Δ KDA</span><strong>${formatSignedFixed(bestCut.deltaKda, 2)}</strong></div>
              <div class="dossier-stat-box"><span>Δ Daño</span><strong>${formatSignedFixed(bestCut.deltaDmg, 1)}</strong></div>
            </div>
          `
              : `<p class="chart-empty">Se necesitan al menos 2 cortes registrados para calcular el mejor periodo.</p>`
          }
          <h3 style="margin:1rem 0 0.5rem;">Récords y posición en el clan</h3>
          <div class="dossier-stats-grid">
            <div class="dossier-stat-box"><span>RP pico</span><strong>${records.peakRp.toLocaleString('es-MX')}</strong></div>
            <div class="dossier-stat-box"><span>Salto RP</span><strong>${records.maxRpJump > 0 ? `+${records.maxRpJump}` : '0'}</strong></div>
            <div class="dossier-stat-box"><span>Mejor KDA</span><strong>${records.peakKda.toFixed(2)}</strong></div>
            <div class="dossier-stat-box"><span>Daño pico</span><strong>${records.peakAvgDamage.toFixed(1)}</strong></div>
            <div class="dossier-stat-box"><span>Rank RP</span><strong>#${clanRanks.rp}</strong></div>
            <div class="dossier-stat-box"><span>Rank KDA</span><strong>#${clanRanks.kda}</strong></div>
            <div class="dossier-stat-box"><span>Rank Daño</span><strong>#${clanRanks.avgDamage}</strong></div>
            <div class="dossier-stat-box"><span>Rank Wins</span><strong>#${clanRanks.wins}</strong></div>
          </div>
        </section>

        <section class="tac-panel">
          <h2>Medallas del periodo activo</h2>
          ${
            medals.length > 0
              ? `<div class="medals-row">${medals
                  .map(
                    (m) =>
                      `<span class="medal-chip ${m.group === 'roast' ? 'is-roast' : ''}">${escapeHtml(m.emoji)} ${escapeHtml(m.title)} (${escapeHtml(m.primaryValue)})</span>`
                  )
                  .join('')}</div>`
              : `<p class="chart-empty">Sin medallas asignadas en este periodo.</p>`
          }

          <h3 style="margin:1.1rem 0 0.6rem;">Evolución de rango</h3>
          <ul class="timeline-list">
            ${rankTimeline
              .map((t) => {
                const tm = TIER_META[t.rankTier] || TIER_META.Silver;
                return `
                  <li class="timeline-item" style="--tier-color:${tm.color};">
                    <span><strong>${escapeHtml(formatShortDate(t.date))}</strong> · ${t.rp.toLocaleString('es-MX')} RP</span>
                    <span>${
                      t.rankChanged
                        ? `${escapeHtml(t.prevRank)} → <strong>${escapeHtml(t.rank)}</strong>`
                        : escapeHtml(t.rank)
                    }</span>
                  </li>
                `;
              })
              .join('')}
          </ul>
        </section>
      </div>

      <section class="tac-panel">
        <h2>Comparación vs promedio del equipo</h2>
        ${vsTeamAvg
          .map((row) => {
            const pctWidth = Math.min(100, Math.max(8, 50 + row.diffPct / 2));
            const cls = row.diffPct > 0 ? 'is-pos' : row.diffPct < 0 ? 'is-neg' : '';
            return `
              <div class="vs-avg-row">
                <span><strong>${escapeHtml(row.label)}</strong></span>
                <div class="vs-avg-track"><span class="vs-avg-fill ${cls}" style="inline-size:${pctWidth}%;"></span></div>
                <span style="text-align:right;font-family:var(--font-mono);">${escapeHtml(row.fmt(row.playerVal))} (${row.diffPct > 0 ? '+' : ''}${row.diffPct}%)</span>
              </div>
            `;
          })
          .join('')}
      </section>
    </div>
  `;

  renderPersonalHistoryChart(body.querySelector('#dossier-history-chart'), {
    player: p,
    historySeries,
    teamAvgSeries,
    metricKey,
  });
}
