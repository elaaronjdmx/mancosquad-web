/**
 * Renderizadores de UI para Fase 2:
 *  - Tarjeta "¿Quién jugó recientemente y juntos?" en #inicio
 *  - Sub-pestaña "Partidas y Mapas" en #stats/partidas
 *  - Bloque Fase 2 (AIM, tiro más largo, últimas partidas) en expediente #jugador/<tag>
 */

import { renderAvatarHtml } from './avatars.js';
import { ROSTER } from './config.js';
import {
  buildMatchGroups,
  computeBestLineups,
  computeMapStats,
  computeMatchHighlights,
  computePlayerAimStats,
  detectRecentSession,
  detectSnapshotActivity,
} from './matches.js';

let latestSessionCopyText = '';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatCdmxTime(isoStr) {
  if (!isoStr) return 'Reciente';
  const ms = Date.parse(isoStr);
  if (!Number.isFinite(ms)) return String(isoStr);
  try {
    return new Intl.DateTimeFormat('es-MX', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'America/Mexico_City',
    }).format(new Date(ms));
  } catch {
    return isoStr.slice(0, 16).replace('T', ' ');
  }
}

function formatDuration(sec) {
  const total = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
}

export function getLatestSessionCopyText() {
  return latestSessionCopyText;
}

export function renderRecentActivityCard(data, evolutionRows = [], { isAdmin = false } = {}) {
  const panel = document.getElementById('recent-squad-panel');
  if (!panel || !data) return;

  const roster = Array.isArray(data.resumenActual) && data.resumenActual.length > 0 ? data.resumenActual : ROSTER;
  const tierByTag = new Map((data.resumenActual || []).map((p) => [p.gamertag.toLowerCase(), p.rankTier]));
  const partidas = Array.isArray(data.partidas) ? data.partidas : [];

  if (partidas.length > 0) {
    const sessionData = detectRecentSession(partidas, roster);
    const s = sessionData.latest;
    if (!s) return;
    latestSessionCopyText = s.whatsappText || '';

    const modeCls = `session-badge--${escapeHtml(s.mode)}`;
    const mapSummary = s.maps.map((m) => (m.count > 1 ? `${m.name} (${m.count})` : m.name)).join(' · ') || '—';

    const playedHtml = s.participants
      .map((p) => {
        const tier = tierByTag.get(p.gamertag.toLowerCase()) || 'Silver';
        return `
          <div class="recent-chip is-active">
            <button type="button" class="recent-chip-main" data-open-profile="${escapeHtml(p.gamertag)}" aria-label="Abrir expediente de ${escapeHtml(p.nickname)}">
              ${renderAvatarHtml(p.gamertag, { size: 'xs', tier })}
              <span class="recent-chip-info">
                <strong>${escapeHtml(p.nickname)}</strong>
                <small>${p.kills}K · ${Math.round(p.damageDealt)} dmg · ${p.matches}p</small>
              </span>
            </button>
          </div>
        `;
      })
      .join('');

    const absentHtml = s.absentees
      .map((p) => {
        const tier = tierByTag.get(p.gamertag.toLowerCase()) || 'Silver';
        return `
          <div class="recent-chip is-absent">
            <button type="button" class="recent-chip-main" data-open-profile="${escapeHtml(p.gamertag)}" aria-label="Abrir expediente de ${escapeHtml(p.nickname)}">
              ${renderAvatarHtml(p.gamertag, { size: 'xs', tier })}
              <span class="recent-chip-info">
                <strong>${escapeHtml(p.nickname)}</strong>
                <small>En la banca</small>
              </span>
            </button>
            <button type="button" class="recent-react-btn" data-react-player="${escapeHtml(p.gamertag)}" aria-label="Mandar carrilla a ${escapeHtml(p.nickname)}">⚡</button>
          </div>
        `;
      })
      .join('');

    panel.innerHTML = `
      <header class="recent-head">
        <div>
          <p class="section-eyebrow">Registro por partida · ${escapeHtml(formatCdmxTime(s.endedAt))}</p>
          <h2 id="recent-squad-heading">🪂 ¿Quién jugó recientemente?</h2>
        </div>
        <div class="recent-head-actions">
          <span class="session-badge ${modeCls}">${escapeHtml(s.badge)}</span>
          <button type="button" class="btn btn--secondary btn--sm" data-copy-session>📋 Copiar carrilla</button>
        </div>
      </header>
      <div class="recent-story">
        <p class="news-headline">${escapeHtml(s.headline)}</p>
        <p class="recent-commentary">${escapeHtml(s.commentary)}</p>
      </div>
      <div class="recent-metrics">
        <div class="recent-metric"><span>Partidas</span><strong>${s.matchCount}</strong></div>
        <div class="recent-metric"><span>Mapas</span><strong>${escapeHtml(mapSummary)}</strong></div>
        <div class="recent-metric"><span>Mejor puesto</span><strong>${s.bestPlace > 0 ? `#${s.bestPlace}` : '—'}</strong></div>
        <div class="recent-metric"><span>${s.wins > 0 ? 'Chicken Dinners' : 'Kills sesión'}</span><strong>${s.wins > 0 ? `🐔 ${s.wins}` : s.totalKills}</strong></div>
      </div>
      <div class="recent-roster-groups">
        <div class="recent-group">
          <span class="recent-group-label">Jugaron (${s.participants.length})</span>
          <div class="recent-chips">${playedHtml}</div>
        </div>
        ${
          s.absentees.length
            ? `
          <div class="recent-group">
            <span class="recent-group-label">Ausentes (${s.absentees.length}) · toca ⚡ para carrilla</span>
            <div class="recent-chips">${absentHtml}</div>
          </div>
        `
            : ''
        }
      </div>
      <div class="recent-footer">
        <a href="#stats/partidas" class="btn btn--ghost btn--sm">Ver mapas, escuadras y AIM →</a>
      </div>
    `;
    return;
  }

  // Respaldo honesto por actividad de cortes (cuando la pestaña "Partidas" aún no tiene filas)
  const snap = detectSnapshotActivity(evolutionRows, roster, data.lastUpdated);
  latestSessionCopyText = snap.whatsappText || '';

  const activeHtml = snap.active
    .map((p) => {
      const tier = tierByTag.get(p.gamertag.toLowerCase()) || 'Silver';
      return `
        <div class="recent-chip is-active">
          <button type="button" class="recent-chip-main" data-open-profile="${escapeHtml(p.gamertag)}">
            ${renderAvatarHtml(p.gamertag, { size: 'xs', tier })}
            <span class="recent-chip-info">
              <strong>${escapeHtml(p.nickname)}</strong>
              <small>+${p.deltaRounds} ${p.deltaRounds === 1 ? 'partida' : 'partidas'}${p.deltaWins > 0 ? ` · +${p.deltaWins}W` : ''}</small>
            </span>
          </button>
        </div>
      `;
    })
    .join('');

  const absentHtml = snap.inactive
    .map((p) => {
      const tier = tierByTag.get(p.gamertag.toLowerCase()) || 'Silver';
      return `
        <div class="recent-chip is-absent">
          <button type="button" class="recent-chip-main" data-open-profile="${escapeHtml(p.gamertag)}">
            ${renderAvatarHtml(p.gamertag, { size: 'xs', tier })}
            <span class="recent-chip-info">
              <strong>${escapeHtml(p.nickname)}</strong>
              <small>Sin partidas</small>
            </span>
          </button>
          <button type="button" class="recent-react-btn" data-react-player="${escapeHtml(p.gamertag)}" aria-label="Mandar carrilla a ${escapeHtml(p.nickname)}">⚡</button>
        </div>
      `;
    })
    .join('');

  panel.innerHTML = `
    <header class="recent-head">
      <div>
        <p class="section-eyebrow">Actividad reciente del escuadrón</p>
        <h2 id="recent-squad-heading">🪂 ¿Quién jugó recientemente?</h2>
      </div>
      <div class="recent-head-actions">
        <span class="session-badge session-badge--snapshot">${escapeHtml(snap.badge)}</span>
        <button type="button" class="btn btn--secondary btn--sm" data-copy-session>📋 Copiar carrilla</button>
      </div>
    </header>
    <div class="recent-story">
      <p class="news-headline">${escapeHtml(snap.headline)}</p>
      <p class="recent-commentary">${escapeHtml(snap.commentary)}</p>
    </div>
    <div class="recent-roster-groups">
      ${
        snap.active.length
          ? `
        <div class="recent-group">
          <span class="recent-group-label">Con actividad (${snap.active.length})</span>
          <div class="recent-chips">${activeHtml}</div>
        </div>
      `
          : ''
      }
      ${
        snap.inactive.length
          ? `
        <div class="recent-group">
          <span class="recent-group-label">En la banca (${snap.inactive.length}) · toca ⚡ para carrilla</span>
          <div class="recent-chips">${absentHtml}</div>
        </div>
      `
          : ''
      }
    </div>
    <div class="recent-footer">
      <a href="#stats/partidas" class="btn btn--ghost btn--sm">Explorar Partidas y Mapas →</a>
      <p class="matches-admin-hint" data-admin-only ${isAdmin ? '' : 'hidden'}>
        Admin: actualiza Apps Script (pestaña <code>Partidas</code>) para activar detección exacta de quién jugó juntos, mapas, AIM y Paracaidista profesional.
      </p>
    </div>
  `;
}

export function renderMatchesSubPanel(data, { isAdmin = false } = {}) {
  const container = document.getElementById('stats-panel-partidas');
  if (!container || !data) return;

  const partidas = Array.isArray(data.partidas) ? data.partidas : [];
  if (partidas.length === 0) {
    container.innerHTML = `
      <div class="tac-panel matches-empty">
        <p class="section-eyebrow">Fase 2 · Análisis por partida</p>
        <h2>Partidas y Mapas en espera</h2>
        <p>En cuanto se registren partidas recientes del escuadrón aparecerán aquí:</p>
        <ul class="matches-preview-list">
          <li>🪂 <strong>Quién jugó juntos</strong> (escuadra de 4, trío, dúo, llanero o clan partido)</li>
          <li>👥 <strong>Mejor escuadrón de 4</strong> (combinación con mayor Win % y mejor puesto)</li>
          <li>🗺️ <strong>Mapas favoritos y malditos</strong> (Erangel, Miramar, Taego, Rondo…)</li>
          <li>🎯 <strong>Precisión AIM</strong> (headshots %, DBNOs/p y tiro más largo)</li>
          <li>🏆 <strong>Wins únicas del escuadrón</strong> y premio <strong>Paracaidista profesional</strong></li>
        </ul>
        <p class="matches-admin-hint" data-admin-only ${isAdmin ? '' : 'hidden'}>
          Admin: pega el nuevo <code>apps-script/pubg_clan_apps_script.gs</code>, publica una nueva versión web manteniendo la URL <code>/exec</code> y ejecuta <strong>PUBG Clan → Actualizar partidas recientes (Fase 2)</strong>.
        </p>
      </div>
    `;
    return;
  }

  const roster = Array.isArray(data.resumenActual) && data.resumenActual.length > 0 ? data.resumenActual : ROSTER;
  const tierByTag = new Map((data.resumenActual || []).map((p) => [p.gamertag.toLowerCase(), p.rankTier]));
  const highlights = computeMatchHighlights(partidas);
  const mapStats = computeMapStats(partidas);
  const lineups = computeBestLineups(partidas);
  const aimList = [...computePlayerAimStats(partidas).values()].sort(
    (a, b) => b.aimScore - a.aimScore || b.headshotPct - a.headshotPct
  );
  const sessions = detectRecentSession(partidas, roster).recentSessions;

  const comboList = lineups.squads4.length > 0 ? lineups.squads4 : lineups.allCombos;

  container.innerHTML = `
    <div class="matches-highlights-grid">
      <article class="tac-panel match-hl-card">
        <span class="match-hl-label">Partidas registradas</span>
        <strong class="match-hl-value">${highlights.totalMatches}</strong>
        <small>Muestra oficial sincronizada</small>
      </article>
      <article class="tac-panel match-hl-card">
        <span class="match-hl-label">🐔 Wins únicas del escuadrón</span>
        <strong class="match-hl-value">${highlights.uniqueWins.total}</strong>
        <small>${highlights.uniqueWins.squadWins} en equipo · ${highlights.uniqueWins.soloClanWins} individuales</small>
      </article>
      <article class="tac-panel match-hl-card">
        <span class="match-hl-label">🎯 Tiro más largo</span>
        <strong class="match-hl-value">${highlights.longestKill ? `${highlights.longestKill.distance} m` : '—'}</strong>
        <small>${
          highlights.longestKill
            ? `${escapeHtml(highlights.longestKill.nickname)} · ${escapeHtml(highlights.longestKill.mapName)}`
            : 'Sin registros'
        }</small>
      </article>
      <article class="tac-panel match-hl-card">
        <span class="match-hl-label">🔥 Mejor partida</span>
        <strong class="match-hl-value">${highlights.bestMatch ? `${highlights.bestMatch.kills}K · #${highlights.bestMatch.winPlace}` : '—'}</strong>
        <small>${
          highlights.bestMatch
            ? `${escapeHtml(highlights.bestMatch.nickname)} (${Math.round(highlights.bestMatch.damageDealt)} dmg · ${escapeHtml(highlights.bestMatch.mapName)})`
            : 'Sin registros'
        }</small>
      </article>
      <article class="tac-panel match-hl-card match-hl-card--roast">
        <span class="match-hl-label">🪂 Paracaidista profesional</span>
        <strong class="match-hl-value">${highlights.parachutist ? escapeHtml(highlights.parachutist.nickname) : 'Vacante'}</strong>
        <small>${
          highlights.parachutist
            ? escapeHtml(
                highlights.parachutist.worstDrop
                  ? `${highlights.parachutist.reason} · ${highlights.parachutist.worstDrop.mapName} (${formatDuration(highlights.parachutist.worstDrop.timeSurvived)})`
                  : highlights.parachutist.reason
              )
            : 'Nadie ha caído antes de 3 min con 0 kills'
        }</small>
      </article>
    </div>

    <div class="matches-two-col">
      <section class="tac-panel">
        <p class="section-eyebrow">${lineups.squads4.length > 0 ? 'Cuartetos del clan' : 'Dúos y tríos registrados'}</p>
        <h2>Mejor alineación</h2>
        ${
          comboList.length > 0
            ? `<div class="lineup-list">
                ${comboList
                  .slice(0, 6)
                  .map(
                    (c, idx) => `
                  <article class="lineup-row ${idx === 0 ? 'is-top' : ''}">
                    <span class="carry-pos">#${idx + 1}</span>
                    <div class="lineup-main">
                      <strong>${escapeHtml(c.nicknames.join(' · '))}</strong>
                      <small>${c.matches} ${c.matches === 1 ? 'partida' : 'partidas'} · Puesto prom. #${c.avgPlace} · ${c.avgSquadKills}K/p</small>
                    </div>
                    <div class="carry-score-col">
                      <strong>${c.winPct}%</strong>
                      <span>${c.wins}W · Top5 ${c.top5Pct}%</span>
                    </div>
                  </article>
                `
                  )
                  .join('')}
              </div>`
            : `<p class="chart-empty">Aún faltan partidas compartidas entre 2 o más integrantes.</p>`
        }
      </section>

      <section class="tac-panel">
        <p class="section-eyebrow">Desempeño por terreno</p>
        <h2>Mapas jugados</h2>
        <div class="map-stats-list">
          ${mapStats
            .map(
              (m) => `
            <article class="map-row">
              <div class="map-row-head">
                <strong>${escapeHtml(m.mapName)}</strong>
                <span>${m.matches} ${m.matches === 1 ? 'partida' : 'partidas'} · ${m.wins} ${m.wins === 1 ? 'Win' : 'Wins'} (${m.winPct}%)</span>
              </div>
              <div class="proj-track" aria-hidden="true"><span class="proj-fill" style="inline-size: ${Math.max(6, Math.min(100, m.winPct))}%;"></span></div>
              <small>Puesto prom. #${m.avgPlace} · ${m.totalKills} kills · ${m.avgDamage} daño/p${m.earlyDeaths > 0 ? ` · ${m.earlyDeaths} caídas < 3 min` : ''}</small>
            </article>
          `
            )
            .join('')}
        </div>
      </section>
    </div>

    <section class="tac-panel">
      <p class="section-eyebrow">Headshots · DBNOs · Tiro más largo</p>
      <h2>Precisión AIM real</h2>
      <div class="aim-grid">
        ${aimList
          .map((a) => {
            const tier = tierByTag.get(a.gamertag.toLowerCase()) || 'Silver';
            return `
            <article class="aim-card">
              <div class="aim-head">
                ${renderAvatarHtml(a.gamertag, { size: 'xs', tier, clickable: true })}
                <div>
                  <button type="button" class="player-link-btn" data-open-profile="${escapeHtml(a.gamertag)}">${escapeHtml(a.nickname)}</button>
                  <small>${a.matches}p · ${a.kills} kills</small>
                </div>
                <strong class="aim-score">${a.aimScore}</strong>
              </div>
              <div class="aim-meta">
                <span>HS ${a.headshotPct}%</span>
                <span>DBNO ${a.dbnosPerMatch}/p</span>
                <span>Máx ${a.longestKill} m</span>
              </div>
            </article>
          `;
          })
          .join('')}
      </div>
    </section>

    <details class="tac-panel evo-detail-collapse">
      <summary>Historial de sesiones recientes (${sessions.length})</summary>
      <div class="sessions-log">
        ${sessions
          .map(
            (s) => `
          <article class="session-log-item">
            <div class="map-row-head">
              <strong>${escapeHtml(s.badge)} · ${escapeHtml(formatCdmxTime(s.endedAt))}</strong>
              <span>${s.matchCount}p · ${s.wins > 0 ? `🐔 ${s.wins}` : `#${s.bestPlace}`}</span>
            </div>
            <p>${escapeHtml(s.headline)}</p>
            <small>${escapeHtml(s.maps.map((m) => m.name).join(', '))} · ${escapeHtml(s.participants.map((p) => p.nickname).join(', '))}</small>
          </article>
        `
          )
          .join('')}
      </div>
    </details>
  `;
}

export function renderDossierMatchIntel(data, gamertag) {
  const grid = document.querySelector('#dossier-content .dossier-grid');
  if (!grid || !data) return;
  grid.querySelector('.matches-dossier-card')?.remove();

  const partidas = Array.isArray(data.partidas) ? data.partidas : [];
  if (partidas.length === 0) return;

  const key = String(gamertag || '').toLowerCase();
  const aim = computePlayerAimStats(partidas).get(key);
  const playerRows = buildMatchGroups(partidas)
    .map((g) => {
      const me = g.allMembers.find((m) => m.gamertag.toLowerCase() === key);
      if (!me) return null;
      const mates = g.squads
        .find((sq) => sq.members.some((m) => m.gamertag.toLowerCase() === key))
        ?.members.filter((m) => m.gamertag.toLowerCase() !== key)
        .map((m) => m.nickname) || [];
      return { g, me, mates };
    })
    .filter(Boolean)
    .slice(0, 5);

  if (!aim || playerRows.length === 0) return;

  const section = document.createElement('section');
  section.className = 'tac-panel matches-dossier-card';
  section.innerHTML = `
    <p class="section-eyebrow">Fase 2 · Datos por partida</p>
    <h2>Precisión AIM y últimas partidas</h2>
    <div class="dossier-stats-grid">
      <div class="dossier-stat-box"><span>AIM</span><strong>${aim.aimScore}</strong></div>
      <div class="dossier-stat-box"><span>Headshots</span><strong>${aim.headshotPct}%</strong></div>
      <div class="dossier-stat-box"><span>DBNOs / p.</span><strong>${aim.dbnosPerMatch}</strong></div>
      <div class="dossier-stat-box"><span>Tiro más largo</span><strong>${aim.longestKill} m</strong></div>
      <div class="dossier-stat-box"><span>Sup. prom.</span><strong>${formatDuration(aim.avgSurvivedSec)}</strong></div>
      <div class="dossier-stat-box"><span>Caídas &lt; 3m</span><strong>${aim.earlyDeaths}</strong></div>
    </div>
    <ul class="timeline-list" style="margin-top:0.85rem;">
      ${playerRows
        .map(
          ({ g, me, mates }) => `
        <li class="timeline-item" style="--tier-color: ${me.winPlace === 1 ? 'var(--gold-bright)' : 'var(--blue-zone)'};">
          <span>
            <strong>${escapeHtml(g.mapName)}</strong> · #${me.winPlace} · ${me.kills}K / ${me.assists}A · ${Math.round(me.damageDealt)} dmg
            <small class="match-mates-line">${mates.length ? `Con ${escapeHtml(mates.join(', '))}` : 'Solo / randoms'}</small>
          </span>
          <span>${escapeHtml(formatCdmxTime(g.createdAt))}</span>
        </li>
      `
        )
        .join('')}
    </ul>
  `;
  grid.append(section);
}
