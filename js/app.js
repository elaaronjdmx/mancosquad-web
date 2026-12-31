import {
  getLatestSessionCopyText,
  renderDossierMatchIntel,
  renderMatchesSubPanel,
  renderRecentActivityCard,
} from './matches-ui.js';
import { initCarrilla } from './carrilla.js?v=371';
import {initLeague,renderLeague} from './liga.js';
import {buildLedger} from './ledger.js';
import {renderFame,renderCareer,periodSummary} from './fame.js';
/**
 * Orquestador principal de MANCOSQUAD 2.0 (Fase 1).
 * Arranque cache-first / skeletons (cero flash demo), enrutador #hash, analítica v2 e interacciones.
 */

import { animateCountUp, initAtmosphere } from './atmosphere.js';
import { initGroupPhoto, renderCalibrationModalBody } from './avatars.js';
import { launchCelebrationBurst, renderChickenDinnerBanner } from './celebration.js';
import { renderProgressChart } from './charts.js';
import { CLAN_CONFIG, ROSTER, getActiveEndpointUrl } from './config.js';
import {
  computeCarryRanking,
  computeDuelAnalysis,
  computePlayerProfileAnalytics,
  computePlayerRating,
  computeSquadAwards,
  computeTeamAverages,
  computeWeeklyEvolution,
  fetchClanData,
  getWeeklyWinGainers,
  normalizePayload,
  readCachedPayload,
  resolvePeriodPreset,
  writeCachedPayload,
} from './data.js';
import { FALLBACK_DATA } from './fallback-data.js';
import { generateClanNews, generateDuelCommentary } from './news.js';
import {
  renderAwardsView,
  renderCarrySection,
  renderClanNews,
  renderDuelComparison,
  renderDuelControls,
  renderDuelHistory,
  renderEvolutionConsolidated,
  renderHeroMeta,
  renderPlayerDossier,
  renderRankings,
  renderSkeletons,
  renderStatsTableAndProjection,
  renderUltimateCards,
} from './render.js';
import { initRouter } from './router.js';
import { shareDuelCard, sharePlayerCard } from './share-card.js';
import {
  isSoundEnabled,
  playAirdropOpen,
  playChickenDinner,
  playFlip,
  playTap,
  toggleSound,
} from './sound.js';

const ADMIN_STORAGE_KEY = 'mancosquad_admin';
const AIRDROP_SESSION_KEY = 'mancosquad_airdrop_opened';

const state = {
  data: null,
  statusMode: 'loading', // 'loading' | 'syncing' | 'live' | 'offline'
  route: { view: 'inicio' },
  statsSubTab: 'tabla',
  periodPreset: '7d',
  userChangedPeriod: false,
  fromDate: '',
  toDate: '',
  podiumMetric: 'kda',
  chartMetric: 'rp',
  profileMetric: 'rp',
  cardSort: 'ovr',
  cardTier: 'all',
  awardFilter: 'all',
  hiddenPlayers: new Set(),
  mobileSortKey: 'rp',
  mobileSortDir: 'desc',
  duelA: 'aaronjdmx',
  duelB: 'BubuSavage24',
  duelHistory: [],
  airdropOpened: false,
  isAdmin: false,
  hasCountedUpInicio: false,
  lastNews: null,
  lastAwards: null,
  lastEvolution: [],
  lastStatusMessage: '',
};

let router = null;
let atmosphere = null;
const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

/* ==========================================================================
 * Helpers de estado y almacenamiento seguro
 * ========================================================================== */

function readSessionAirdrop() {
  try {
    return window.sessionStorage.getItem(AIRDROP_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function saveSessionAirdrop(open) {
  try {
    if (open) window.sessionStorage.setItem(AIRDROP_SESSION_KEY, '1');
    else window.sessionStorage.removeItem(AIRDROP_SESSION_KEY);
  } catch {
    // ignorar
  }
}

function sanitizeDuelEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const a = typeof entry.a === 'string' ? entry.a.trim() : '';
  const b = typeof entry.b === 'string' ? entry.b.trim() : '';
  if (!a || !b) return null;
  const scoreA = Math.max(0, Math.round(Number(entry.scoreA) || 0));
  const scoreB = Math.max(0, Math.round(Number(entry.scoreB) || 0));
  const pctA = Math.max(0, Math.min(100, Math.round(Number(entry.pctA) || 0)));
  const pctB = Math.max(0, Math.min(100, Math.round(Number(entry.pctB) || 0)));
  const ts = Number.isFinite(Number(entry.ts)) ? Number(entry.ts) : 0;
  return { a, b, scoreA, scoreB, pctA, pctB, ts };
}

function readDuelHistory() {
  try {
    const raw = window.localStorage.getItem(CLAN_CONFIG.storageKeys.duelHistory);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeDuelEntry).filter(Boolean).slice(0, 15);
  } catch {
    return [];
  }
}

function saveDuelHistory(entries) {
  try {
    const clean = (Array.isArray(entries) ? entries : []).map(sanitizeDuelEntry).filter(Boolean).slice(0, 15);
    window.localStorage.setItem(CLAN_CONFIG.storageKeys.duelHistory, JSON.stringify(clean));
  } catch {
    // ignorar
  }
}

function pushDuelHistory(analysis) {
  const a = typeof analysis?.playerA?.gamertag === 'string' ? analysis.playerA.gamertag.trim() : '';
  const b = typeof analysis?.playerB?.gamertag === 'string' ? analysis.playerB.gamertag.trim() : '';
  if (!a || !b) return;
  const next = sanitizeDuelEntry({
    a,
    b,
    scoreA: analysis.scoreA,
    scoreB: analysis.scoreB,
    pctA: analysis.pctA,
    pctB: analysis.pctB,
    ts: Date.now(),
  });
  if (!next) return;
  const head = state.duelHistory[0];
  if (
    head &&
    typeof head.a === 'string' &&
    typeof head.b === 'string' &&
    head.a.toLowerCase() === next.a.toLowerCase() &&
    head.b.toLowerCase() === next.b.toLowerCase()
  ) {
    return;
  }
  state.duelHistory = [next, ...state.duelHistory].slice(0, 15);
  saveDuelHistory(state.duelHistory);
}

function announceStatus(message) {
  const statusEl = document.getElementById('app-status');
  if (!statusEl) return;
  if (!message) {
    statusEl.textContent = '';
    return;
  }
  let text = message;
  if (text === state.lastStatusMessage) text += '\u00A0';
  state.lastStatusMessage = text;
  statusEl.textContent = text;
}

function showToast(message, type = 'info') {
  const toast = document.getElementById('toast-banner');
  if (!toast) return;
  toast.textContent = message;
  toast.dataset.type = type;
  toast.hidden = false;
  window.clearTimeout(showToast._timer);
  showToast._timer = window.setTimeout(() => {
    toast.hidden = true;
  }, 4400);
}

function applyPeriodPreset(preset) {
  const snaps = state.data?.snapshots || [];
  const resolved = resolvePeriodPreset(snaps, preset);
  state.periodPreset = resolved.preset;
  state.fromDate = resolved.fromDate;
  state.toDate = resolved.toDate;
}

function syncDuelDefaults(players) {
  if (!players || players.length < 2) return;
  const hasA = players.some((p) => p.gamertag.toLowerCase() === String(state.duelA).toLowerCase());
  const hasB = players.some((p) => p.gamertag.toLowerCase() === String(state.duelB).toLowerCase());
  if (!hasA) state.duelA = players[0].gamertag;
  if (!hasB || state.duelB.toLowerCase() === state.duelA.toLowerCase()) {
    const other = players.find((p) => p.gamertag.toLowerCase() !== state.duelA.toLowerCase());
    state.duelB = other ? other.gamertag : players[1].gamertag;
  }
}

function getDuelObjects() {
  const players = state.data?.resumenActual || [];
  if (players.length < 2) return { analysis: null, commentary: null };
  syncDuelDefaults(players);
  const a = players.find((p) => p.gamertag.toLowerCase() === state.duelA.toLowerCase()) || players[0];
  const b = players.find((p) => p.gamertag.toLowerCase() === state.duelB.toLowerCase()) || players[1];
  const analysis = computeDuelAnalysis(a, b);
  const commentary = generateDuelCommentary(analysis, state.data?.lastUpdated?.slice(0, 10) || '');
  if(commentary && analysis.winner!=='tie'){
    const winner=analysis.winner==='a'?a:b;
    const loser=winner===a?b:a;
    commentary.body+=' '+winner.nickname+' se lleva el título de menos manco del duelo. '+loser.nickname+' exige revancha con el control conectado.';
  }
  return { analysis, commentary };
}

/* ==========================================================================
 * Render global y por vista
 * ========================================================================== */

function syncStatsSubTabs() {
  document.querySelectorAll('[data-stats-subtab]').forEach((btn) => {
    const active = btn.dataset.statsSubtab === state.statsSubTab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('[data-stats-panel]').forEach((panel) => {
    panel.hidden = panel.dataset.statsPanel !== state.statsSubTab;
  });
}

function syncActiveView() {
  const activeView = state.route.view || 'inicio';
  document.querySelectorAll('[data-view]').forEach((sec) => {
    sec.hidden = sec.dataset.view !== activeView;
  });
  const navTarget = activeView === 'jugador' ? '' : activeView;
  document.querySelectorAll('[data-nav-view]').forEach((link) => {
    if (link.dataset.navView === navTarget) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
  syncStatsSubTabs();
  atmosphere?.syncPlayState?.();
}

function duelHash(){
  return '#duelo/'+encodeURIComponent(state.duelA)+'/'+encodeURIComponent(state.duelB);
}
function renderDossierIfActive() {
  if (state.route.view !== 'jugador' || !state.data) return;
  const profile = computePlayerProfileAnalytics(state.route.gamertag, state.data, state.lastAwards);
  if (!profile) {
    router?.navigate({ view: 'inicio' }, { replace: true });
    return;
  }
  const isMvp =
    Boolean(state.lastAwards?.mvpGamertag) &&
    state.lastAwards.mvpGamertag.toLowerCase() === profile.player.gamertag.toLowerCase();
  renderPlayerDossier(profile, state.data.resumenActual, {
    metricKey: state.profileMetric,
    isMvp,
  });
  renderCareer(state.book, profile.player.gamertag, state.lastEvolution.find(e=>e.gamertag.toLowerCase()===profile.player.gamertag.toLowerCase()));
  renderDossierMatchIntel(state.data, profile.player.gamertag);
}

function renderZoomChartIfOpen() {
  const dialog = document.getElementById('chart-zoom-dialog');
  const container = document.getElementById('chart-zoom-container');
  if (!dialog?.open || !container || !state.data) return;
  renderProgressChart(container, {
    history: state.data.historialSemanal,
    snapshots: state.data.snapshots,
    metricKey: state.chartMetric,
    hiddenSet: state.hiddenPlayers,
    fullscreen: true,
  });
  bindLegendToggles(container);
}

function renderEvolutionPart() {
  if (!state.data) return;
  renderEvolutionConsolidated(state.data, state.lastEvolution, {
    preset: state.periodPreset,
    fromDate: state.fromDate,
    toDate: state.toDate,
    metricKey: state.chartMetric,
    hiddenPlayers: state.hiddenPlayers,
  });
  const progressWrap = document.getElementById('progress-chart-container');
  if (progressWrap) bindLegendToggles(progressWrap);
  renderZoomChartIfOpen();
}

function bindLegendToggles(container) {
  container.querySelectorAll('[data-toggle-player]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.togglePlayer;
      if (!key) return;
      if (state.hiddenPlayers.has(key)) state.hiddenPlayers.delete(key);
      else state.hiddenPlayers.add(key);
      renderEvolutionPart();
    });
  });
}

function renderDuelPart({ recordHistory = false, celebrate = false } = {}) {
  if (!state.data) return;
  syncDuelDefaults(state.data.resumenActual);
  if(state.route.view==='duelo' && location.hash!==duelHash()) history.replaceState(null,'',duelHash());
  document.getElementById('liga-duel').href='#liga/retos/'+encodeURIComponent(state.duelA)+'/'+encodeURIComponent(state.duelB);
  renderDuelControls(state.data.resumenActual, state.duelA, state.duelB);
  const { analysis, commentary } = getDuelObjects();
  if (!analysis) return;
  renderDuelComparison(analysis, commentary);
  if (recordHistory) pushDuelHistory(analysis);
  renderDuelHistory(state.duelHistory, state.data.resumenActual);

  if (celebrate && analysis.winner !== 'tie' && Math.max(analysis.pctA, analysis.pctB) >= 55) {
    const arena = document.getElementById('duel-arena');
    launchCelebrationBurst({ originEl: arena, theme: 'gold', confettiCount: 28, sparkCount: 26, durationMs: 1800 });
  }
}

function renderEditionCards(...args){
  renderUltimateCards(...args);
  document.querySelectorAll('[data-card-gamertag]').forEach(card=>{
    const m=state.book?.members.get(card.dataset.cardGamertag.toLowerCase());
    if(!m)return;
    const edition=card.classList.contains('is-mvp')?['gold','Oro']:
      m.aliases.some(a=>a.title==='Campero maestro')?['camo','Camuflaje']:
      m.medals.some(a=>a.id==='mvp')?['legacy','Prestigio']:
      m.records.length?['ice','Récord']:
      m.aliases.some(a=>a.title==='Manco de honor')?['kraft','Cartón de lujo']:
      m.level>=5?['steel','Veterano']:['base','Recluta'];
    card.dataset.edition=edition[0];
    card.querySelector('.edition-label').textContent=edition[1]+' · Nv. '+m.level;
  });
}

function renderAll({ animateInicio = false } = {}) {
  if (!state.data) return;
  const { data } = state;

  state.lastEvolution = computeWeeklyEvolution(
    data.historialSemanal,
    state.fromDate,
    state.toDate,
    data.resumenActual
  );
  if(state.bookData!==data){
    state.book=buildLedger(data);
    state.bookData=data;
    renderFame(state.book);
  }
  state.lastAwards = computeSquadAwards(data.resumenActual, state.lastEvolution);
  state.lastNews = generateClanNews({
    data,
    evolutionRows: state.lastEvolution,
    awards: state.lastAwards,
    fromDate: state.fromDate,
    toDate: state.toDate,
  });

  const roast=[...state.book.members.values()].flatMap(m=>m.aliases.map(a=>({a,p:m.p})));
  if(roast.length){
    const line=roast.map(({a,p})=>p.nickname+' · '+a.title).join(' / ');
    state.lastNews.whatsappText+='\n\n🥔 *Carrilla de temporada*\n'+line;
  }
  renderHeroMeta(data, {
    mvpGamertag: state.lastAwards.mvpGamertag,
    statusMode: state.statusMode,
  });

  const winGainers = getWeeklyWinGainers(state.lastEvolution);
  renderChickenDinnerBanner(winGainers, {
    snapshotKey: `${state.fromDate}_${state.toDate}`,
    periodLabel: state.lastNews.periodLabel,
    onCelebrate: () => playChickenDinner(),
    autoBurst: state.route.view === 'inicio',
  });

  renderClanNews(state.lastNews);
  renderRecentActivityCard(data, state.lastEvolution, { isAdmin: state.isAdmin });
  renderMatchesSubPanel(data, { isAdmin: state.isAdmin });
  renderRankings(data.resumenActual, state.podiumMetric);
  renderEditionCards(data.resumenActual, state.lastEvolution, {
    sortKey: state.cardSort,
    tierFilter: state.cardTier,
    mvpGamertag: state.lastAwards.mvpGamertag,
  });

  renderDuelPart({ recordHistory: false, celebrate: false });

  renderStatsTableAndProjection(data.resumenActual, state.lastEvolution, {
    mobileSortKey: state.mobileSortKey,
    mobileSortDir: state.mobileSortDir,
  });

  const carryRows = computeCarryRanking(data.resumenActual);
  const teamAvg = computeTeamAverages(data.resumenActual);
  renderCarrySection(carryRows, teamAvg.avgDamage, teamAvg.kpr);

  renderEvolutionPart();
  renderAwardsView(state.lastAwards, {
    airdropOpened: state.airdropOpened,
    filter: state.awardFilter,
  });
  periodSummary(state);
  renderLeague(state);
  renderDossierIfActive();

  if (animateInicio && state.route.view === 'inicio' && !state.hasCountedUpInicio) {
    state.hasCountedUpInicio = true;
    animateCountUp(document.getElementById('hero-kpis'), 950);
  }
}

/* ==========================================================================
 * Carga de datos en vivo (cero flash demo)
 * ========================================================================== */

function setLoadingButton(loading) {
  const refreshBtn = document.getElementById('refresh-btn');
  if (!refreshBtn) return;
  refreshBtn.disabled = loading;
  refreshBtn.classList.toggle('is-loading', loading);
  refreshBtn.setAttribute('aria-busy', String(loading));
}

async function fetchAndApplyLive({ isManual = false } = {}) {
  const endpoint = getActiveEndpointUrl();
  if (!endpoint) {
    if (!state.data) {
      state.data = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
      state.statusMode = 'offline';
      applyPeriodPreset('7d');
      renderSkeletons(false);
      renderAll({ animateInicio: true });
    }
    if (isManual && state.isAdmin) openEndpointDialog();
    return false;
  }

  setLoadingButton(true);
  if (state.data) {
    state.statusMode = 'syncing';
    renderHeroMeta(state.data, {
      mvpGamertag: state.lastAwards?.mvpGamertag,
      statusMode: 'syncing',
    });
  } else {
    window.setTimeout(() => {
      if (!state.data) announceStatus('Cargando estadísticas del clan…');
    }, 100);
  }

  try {
    const liveData = await fetchClanData(endpoint);
    writeCachedPayload(liveData);
    state.data = liveData;
    state.statusMode = 'live';
    if (!state.userChangedPeriod || !state.toDate) {
      applyPeriodPreset('7d');
    }
    renderSkeletons(false);
    renderAll({ animateInicio: true });
    announceStatus('');
    if (isManual) showToast('Estadísticas actualizadas en vivo.', 'success');
    return true;
  } catch (err) {
    const msg = err?.message || 'No se pudo conectar con el servidor.';
    if (state.data) {
      state.statusMode = state.data.isDemoFallback ? 'offline' : 'cached';
      renderHeroMeta(state.data, {
        mvpGamertag: state.lastAwards?.mvpGamertag,
        statusMode: state.statusMode,
      });
      if (!state.data.isDemoFallback) {
        const lastDate = state.data.lastUpdated || 'fecha previa';
        showToast(`Sin conexión con el servidor — mostrando último corte real (${lastDate}).`, 'info');
        announceStatus(`Sin conexión — mostrando último corte real (${lastDate}).`);
      }
    } else {
      state.data = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
      state.statusMode = 'offline';
      applyPeriodPreset('7d');
      renderSkeletons(false);
      renderAll({ animateInicio: true });
      announceStatus('Mostrando respaldo local por falta de conexión.');
    }
    if (isManual && state.isAdmin) {
      showToast(`Error admin: ${msg}`, 'error');
    }
    return false;
  } finally {
    setLoadingButton(false);
  }
}

/* ==========================================================================
 * Modales, Admin y Tabla ordenable
 * ========================================================================== */

function setupDialogLightDismissFallback() {
  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => dialog.close());
    });
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) dialog.close();
      });
    }
  });
}

function openEndpointDialog() {
  const dialog = document.getElementById('endpoint-dialog');
  const input = document.getElementById('endpoint-url-input');
  const feedback = document.getElementById('endpoint-feedback');
  if (!dialog) return;
  if (input) input.value = getActiveEndpointUrl();
  if (feedback) feedback.textContent = '';
  dialog.showModal();
}

function openAvatarDialog() {
  const dialog = document.getElementById('avatar-dialog');
  const body = document.getElementById('avatar-dialog-body');
  if (!dialog || !body) return;
  renderCalibrationModalBody(body, () => renderAll());
  dialog.showModal();
}

function setupSortableTable() {
  const table = document.getElementById('full-stats-table');
  const tbody = table?.querySelector('tbody');
  const status = document.getElementById('table-sort-status');
  if (!table || !tbody) return;

  const sortBy = (button) => {
    const th = button.closest('th');
    if (!th) return;
    const isNumeric = th.dataset.type === 'number';
    const currentSort = th.getAttribute('aria-sort');
    const direction = !currentSort
      ? isNumeric
        ? 'descending'
        : 'ascending'
      : currentSort === 'ascending'
        ? 'descending'
        : 'ascending';

    for (const h of table.tHead.rows[0].cells) h.removeAttribute('aria-sort');
    th.setAttribute('aria-sort', direction);

    const colIdx = th.cellIndex;
    const factor = direction === 'ascending' ? 1 : -1;
    const rows = [...tbody.rows];
    const keyed = rows.map((row) => ({
      row,
      val: row.cells[colIdx]?.dataset.value ?? row.cells[colIdx]?.textContent.trim() ?? '',
    }));
    keyed.sort((a, b) =>
      isNumeric ? factor * (Number(a.val) - Number(b.val)) : factor * collator.compare(String(a.val), String(b.val))
    );

    const apply = () => {
      for (const item of keyed) tbody.appendChild(item.row);
    };
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduceMotion && typeof table.startViewTransition === 'function') {
      table.startViewTransition(apply);
    } else {
      apply();
    }

    if (status) {
      status.textContent = `Tabla ordenada por ${button.textContent.trim()}, ${direction === 'ascending' ? 'ascendente' : 'descendente'}.`;
    }
  };

  table.addEventListener('command', (event) => {
    if (event.command === '--sort' && event.source) sortBy(event.source);
  });

  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    for (const btn of table.tHead.querySelectorAll('button[command="--sort"]')) {
      btn.addEventListener('click', () => sortBy(btn));
    }
  }
}

function applyAdminVisibility() {
  document.querySelectorAll('[data-admin-only]').forEach((el) => {
    el.hidden = !state.isAdmin;
  });
}

function initAdminMode() {
  const params = new URLSearchParams(window.location.search);
  const urlAdmin = params.get('admin');
  if (urlAdmin === '1') {
    state.isAdmin = true;
    try { window.localStorage.setItem(ADMIN_STORAGE_KEY, '1'); } catch {}
  } else if (urlAdmin === '0') {
    state.isAdmin = false;
    try { window.localStorage.removeItem(ADMIN_STORAGE_KEY); } catch {}
  } else {
    try { state.isAdmin = window.localStorage.getItem(ADMIN_STORAGE_KEY) === '1'; } catch {}
  }
  applyAdminVisibility();

  const crest = document.getElementById('hero-crest-trigger');
  if (crest) {
    let taps = [];
    crest.addEventListener('click', () => {
      const now = Date.now();
      taps = taps.filter((t) => now - t < 2500);
      taps.push(now);
      if (taps.length >= 5) {
        taps = [];
        state.isAdmin = !state.isAdmin;
        try {
          if (state.isAdmin) window.localStorage.setItem(ADMIN_STORAGE_KEY, '1');
          else window.localStorage.removeItem(ADMIN_STORAGE_KEY);
        } catch {}
        applyAdminVisibility();
        showToast(state.isAdmin ? 'Modo administrador activado.' : 'Modo administrador desactivado.', 'info');
      }
    });
  }
}

function setupHolographicTilt() {
  const allow = window.matchMedia?.('(hover: hover) and (prefers-reduced-motion: no-preference)');
  if (!allow?.matches) return;

  let rafId = null;
  let lastEvent = null;

  const update = () => {
    rafId = null;
    if (!lastEvent) return;
    const card = lastEvent.target.closest?.('.ut-card');
    if (!card || card.classList.contains('is-flipped')) return;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = Math.max(0, Math.min(100, ((lastEvent.clientX - rect.left) / rect.width) * 100));
    const py = Math.max(0, Math.min(100, ((lastEvent.clientY - rect.top) / rect.height) * 100));
    card.style.setProperty('--px', `${px.toFixed(1)}%`);
    card.style.setProperty('--py', `${py.toFixed(1)}%`);
  };

  document.addEventListener('pointermove', (e) => {
    if (!e.target.closest?.('.ut-card')) return;
    lastEvent = e;
    if (rafId === null) rafId = window.requestAnimationFrame(update);
  }, { passive: true });
}

/* ==========================================================================
 * Eventos delegados e interacciones
 * ========================================================================== */

async function copyNewsToClipboard() {
  const text = state.lastNews?.whatsappText;
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    showToast('Resumen MANCOSQUAD NEWS copiado para WhatsApp.', 'success');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Resumen copiado para WhatsApp.', 'success');
    } catch {
      showToast('No se pudo copiar automáticamente.', 'error');
    }
    ta.remove();
  }
}

function setupEvents() {
  // Sonido opcional
  const soundBtn = document.getElementById('sound-toggle-btn');
  const syncSoundUi = () => {
    if (!soundBtn) return;
    const on = isSoundEnabled();
    soundBtn.setAttribute('aria-pressed', String(on));
    soundBtn.setAttribute('aria-label', on ? 'Silenciar sonidos opcionales' : 'Activar sonidos opcionales');
    const icon = soundBtn.querySelector('.sound-icon');
    const label = soundBtn.querySelector('.sound-label');
    if (icon) icon.textContent = on ? '🔊' : '🔇';
    if (label) label.textContent = on ? 'Activo' : 'Sonido';
  };
  soundBtn?.addEventListener('click', () => {
    toggleSound();
    syncSoundUi();
  });
  syncSoundUi();

  document.getElementById('refresh-btn')?.addEventListener('click', () => fetchAndApplyLive({ isManual: true }));
  document.getElementById('dossier-back-btn')?.addEventListener('click', () => router?.goBack());

  // Modales admin
  document.querySelectorAll('[data-open-endpoint]').forEach((b) => b.addEventListener('click', openEndpointDialog));
  document.querySelectorAll('[data-open-avatars]').forEach((b) => b.addEventListener('click', openAvatarDialog));

  const endpointForm = document.getElementById('endpoint-form');
  endpointForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = document.getElementById('endpoint-url-input');
    const feedback = document.getElementById('endpoint-feedback');
    const url = (input?.value || '').trim();
    if (!url) {
      try { window.localStorage.removeItem(CLAN_CONFIG.storageKeys.endpointUrl); } catch {}
      if (feedback) feedback.textContent = 'URL limpiada. Usando respaldo local.';
      state.data = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
      state.statusMode = 'offline';
      applyPeriodPreset('7d');
      renderAll();
      return;
    }
    if (feedback) feedback.textContent = 'Probando conexión…';
    try {
      const liveData = await fetchClanData(url);
      try { window.localStorage.setItem(CLAN_CONFIG.storageKeys.endpointUrl, url); } catch {}
      writeCachedPayload(liveData);
      state.data = liveData;
      state.statusMode = 'live';
      applyPeriodPreset('7d');
      renderAll();
      document.getElementById('endpoint-dialog')?.close();
      showToast('Google Sheet conectado en vivo.', 'success');
    } catch (err) {
      if (feedback) feedback.textContent = err?.message || 'Error al conectar.';
    }
  });

  document.getElementById('reset-demo-btn')?.addEventListener('click', () => {
    try { window.localStorage.removeItem(CLAN_CONFIG.storageKeys.endpointUrl); } catch {}
    state.data = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
    state.statusMode = 'offline';
    applyPeriodPreset('7d');
    renderAll();
    document.getElementById('endpoint-dialog')?.close();
    showToast('Mostrando respaldo local.', 'info');
  });

  // Sort móvil
  const mobileSortSelect = document.getElementById('mobile-sort-select');
  const mobileSortDirBtn = document.getElementById('mobile-sort-dir-btn');
  const updateDirLabel = () => {
    if (!mobileSortDirBtn) return;
    const isDesc = state.mobileSortDir === 'desc';
    mobileSortDirBtn.setAttribute('aria-pressed', String(!isDesc));
    mobileSortDirBtn.textContent = isDesc ? '↓ Mayor' : '↑ Menor';
  };
  mobileSortSelect?.addEventListener('change', () => {
    state.mobileSortKey = mobileSortSelect.value || 'rp';
    state.mobileSortDir = state.mobileSortKey === 'nickname' ? 'asc' : 'desc';
    updateDirLabel();
    if (state.data) {
      renderStatsTableAndProjection(state.data.resumenActual, state.lastEvolution, {
        mobileSortKey: state.mobileSortKey,
        mobileSortDir: state.mobileSortDir,
      });
    }
  });
  mobileSortDirBtn?.addEventListener('click', () => {
    state.mobileSortDir = state.mobileSortDir === 'desc' ? 'asc' : 'desc';
    updateDirLabel();
    if (state.data) {
      renderStatsTableAndProjection(state.data.resumenActual, state.lastEvolution, {
        mobileSortKey: state.mobileSortKey,
        mobileSortDir: state.mobileSortDir,
      });
    }
  });

  // Selectores de evolución manuales
  document.getElementById('evo-from-select')?.addEventListener('change', (e) => {
    state.userChangedPeriod = true;
    state.periodPreset = 'custom';
    state.fromDate = e.target.value;
    if (state.fromDate && state.toDate && state.fromDate > state.toDate) {
      [state.fromDate, state.toDate] = [state.toDate, state.fromDate];
    }
    renderAll();
  });
  document.getElementById('evo-to-select')?.addEventListener('change', (e) => {
    state.userChangedPeriod = true;
    state.periodPreset = 'custom';
    state.toDate = e.target.value;
    if (state.fromDate && state.toDate && state.fromDate > state.toDate) {
      [state.fromDate, state.toDate] = [state.toDate, state.fromDate];
    }
    renderAll();
  });

  // Orden cartas UT
  document.getElementById('card-sort-select')?.addEventListener('change', (e) => {
    state.cardSort = e.target.value || 'ovr';
    if (state.data) {
      renderEditionCards(state.data.resumenActual, state.lastEvolution, {
        sortKey: state.cardSort,
        tierFilter: state.cardTier,
        mvpGamertag: state.lastAwards?.mvpGamertag,
      });
    }
  });

  document.getElementById('copy-duel')?.addEventListener('click', async () => {
    if (!state.data) return showToast('Espera el corte del clan.');
    const url = new URL(duelHash(), location.href).href;
    try { await navigator.clipboard.writeText(url); showToast('Enlace del duelo copiado.', 'success'); }
    catch { window.prompt('Copia este enlace del duelo', url); }
  });
  // Duelo 1v1
  document.getElementById('duel-player-a')?.addEventListener('change', (e) => {
    if (e.target.value.toLowerCase() === String(state.duelB).toLowerCase()) state.duelB = state.duelA;
    state.duelA = e.target.value;
    playTap();
    renderDuelPart({ recordHistory: true, celebrate: true });
  });
  document.getElementById('duel-player-b')?.addEventListener('change', (e) => {
    if (e.target.value.toLowerCase() === String(state.duelA).toLowerCase()) state.duelA = state.duelB;
    state.duelB = e.target.value;
    playTap();
    renderDuelPart({ recordHistory: true, celebrate: true });
  });
  document.getElementById('duel-swap-btn')?.addEventListener('click', () => {
    [state.duelA, state.duelB] = [state.duelB, state.duelA];
    playTap();
    renderDuelPart({ recordHistory: true, celebrate: false });
  });
  document.getElementById('duel-random-btn')?.addEventListener('click', () => {
    const pool = state.data?.resumenActual || [];
    if (pool.length < 2) return;
    const i = Math.floor(Math.random() * pool.length);
    let j = Math.floor(Math.random() * pool.length);
    if (j === i) j = (i + 1) % pool.length;
    state.duelA = pool[i].gamertag;
    state.duelB = pool[j].gamertag;
    playTap();
    renderDuelPart({ recordHistory: true, celebrate: true });
  });
  document.getElementById('duel-share-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const { analysis, commentary } = getDuelObjects();
    if (!analysis) return;
    btn.disabled = true;
    try {
      const res = await shareDuelCard(analysis, commentary, { lastUpdated: state.data?.lastUpdated });
      if (res.mode === 'download') showToast(`Duelo guardado (${res.filename}).`, 'success');
      else if (res.mode === 'share') showToast('¡Duelo listo para compartir!', 'success');
    } catch (err) {
      showToast(err?.message || 'No se pudo generar la imagen.', 'error');
    } finally {
      btn.disabled = false;
    }
  });
  document.getElementById('duel-history-clear')?.addEventListener('click', () => {
    state.duelHistory = [];
    saveDuelHistory([]);
    renderDuelHistory([], state.data?.resumenActual || []);
    showToast('Historial de duelos limpiado.', 'info');
  });

  // Airdrop semanal
  document.getElementById('airdrop-open-btn')?.addEventListener('click', (e) => {
    state.airdropOpened = true;
    saveSessionAirdrop(true);
    playAirdropOpen();
    launchCelebrationBurst({ originEl: e.currentTarget, theme: 'airdrop', confettiCount: 74, sparkCount: 46, durationMs: 2600 });
    renderAwardsView(state.lastAwards, { airdropOpened: true, filter: state.awardFilter });
  });
  document.getElementById('airdrop-reset-btn')?.addEventListener('click', () => {
    state.airdropOpened = false;
    saveSessionAirdrop(false);
    playTap();
    renderAwardsView(state.lastAwards, { airdropOpened: false, filter: state.awardFilter });
  });

  // Delegación global de clics
  document.addEventListener('click', async (event) => {
    const profileBtn = event.target.closest('[data-open-profile]');
    if (profileBtn) {
      const tag = profileBtn.dataset.openProfile;
      if (tag) {
        playTap();
        router?.navigate({ view: 'jugador', gamertag: tag });
      }
      return;
    }

    const challengeBtn = event.target.closest('[data-challenge-duel]');
    if (challengeBtn) {
      const tag = challengeBtn.dataset.challengeDuel;
      const pool = state.data?.resumenActual || [];
      if (tag && pool.length >= 2) {
        state.duelA = tag;
        if (state.duelB.toLowerCase() === tag.toLowerCase()) {
          const other = pool.find((p) => p.gamertag.toLowerCase() !== tag.toLowerCase());
          if (other) state.duelB = other.gamertag;
        }
        playTap();
        renderDuelPart({ recordHistory: true, celebrate: false });
        router?.navigate({ view: 'duelo' });
      }
      return;
    }

    const shareBtn = event.target.closest('[data-share-player]');
    if (shareBtn) {
      event.stopPropagation();
      const tag = shareBtn.dataset.sharePlayer;
      const player = state.data?.resumenActual.find((p) => p.gamertag.toLowerCase() === String(tag || '').toLowerCase());
      if (!player) return;
      const evo = state.lastEvolution.find((e) => e.gamertag.toLowerCase() === player.gamertag.toLowerCase());
      const isMvp =
        Boolean(state.lastAwards?.mvpGamertag) &&
        state.lastAwards.mvpGamertag.toLowerCase() === player.gamertag.toLowerCase();
      shareBtn.disabled = true;
      try {
        const res = await sharePlayerCard(player, evo, {
          seasonLabel: state.data.seasonLabel,
          lastUpdated: state.data.lastUpdated,
          isMvp,
          rating: computePlayerRating(player),
        });
        if (res.mode === 'download') showToast(`Carta guardada (${res.filename}).`, 'success');
        else if (res.mode === 'share') showToast('¡Carta lista para WhatsApp!', 'success');
      } catch (err) {
        showToast(err?.message || 'No se pudo generar la carta.', 'error');
      } finally {
        shareBtn.disabled = false;
      }
      return;
    }

    const flipBtn = event.target.closest('[data-flip-card]');
    if (flipBtn) {
      const card = flipBtn.closest('.ut-card');
      if (!card) return;
      const flipped = card.classList.toggle('is-flipped');
      const front = card.querySelector('.ut-front');
      const back = card.querySelector('.ut-back');
      front?.setAttribute('aria-pressed', String(flipped));
      front?.setAttribute('aria-hidden', String(flipped));
      if (front) front.inert = flipped;
      back?.setAttribute('aria-hidden', String(!flipped));
      if (back) back.inert = !flipped;
      playFlip();
      return;
    }

    const podiumBtn = event.target.closest('[data-podium-metric]');
    if (podiumBtn && state.data) {
      state.podiumMetric = podiumBtn.dataset.podiumMetric;
      document.querySelectorAll('[data-podium-metric]').forEach((b) => {
        const active = b.dataset.podiumMetric === state.podiumMetric;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      playTap();
      renderRankings(state.data.resumenActual, state.podiumMetric);
      return;
    }

    const subTabBtn = event.target.closest('[data-stats-subtab]');
    if (subTabBtn) {
      const sub = subTabBtn.dataset.statsSubtab || 'tabla';
      state.statsSubTab = sub;
      playTap();
      router?.navigate({ view: 'stats', subTab: sub });
      return;
    }

    const presetBtn = event.target.closest('[data-period-preset]');
    if (presetBtn && state.data) {
      state.userChangedPeriod = true;
      applyPeriodPreset(presetBtn.dataset.periodPreset);
      playTap();
      renderAll();
      return;
    }

    const chartMetricBtn = event.target.closest('[data-chart-metric]');
    if (chartMetricBtn) {
      state.chartMetric = chartMetricBtn.dataset.chartMetric;
      document.querySelectorAll('[data-chart-metric]').forEach((b) => {
        const active = b.dataset.chartMetric === state.chartMetric;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      playTap();
      renderEvolutionPart();
      return;
    }

    const profileMetricBtn = event.target.closest('[data-profile-metric]');
    if (profileMetricBtn) {
      state.profileMetric = profileMetricBtn.dataset.profileMetric;
      playTap();
      renderDossierIfActive();
      return;
    }

    const tierBtn = event.target.closest('[data-card-tier]');
    if (tierBtn && state.data) {
      state.cardTier = tierBtn.dataset.cardTier || 'all';
      document.querySelectorAll('[data-card-tier]').forEach((b) => {
        const active = b.dataset.cardTier === state.cardTier;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      playTap();
      renderEditionCards(state.data.resumenActual, state.lastEvolution, {
        sortKey: state.cardSort,
        tierFilter: state.cardTier,
        mvpGamertag: state.lastAwards?.mvpGamertag,
      });
      return;
    }

    const awardFilterBtn = event.target.closest('[data-award-filter]');
    if (awardFilterBtn) {
      state.awardFilter = awardFilterBtn.dataset.awardFilter || 'all';
      playTap();
      renderAwardsView(state.lastAwards, { airdropOpened: state.airdropOpened, filter: state.awardFilter });
      return;
    }

    const histBtn = event.target.closest('[data-duel-history-load]');
    if (histBtn) {
      const [a, b] = String(histBtn.dataset.duelHistoryLoad || '').split('|');
      if (a && b) {
        state.duelA = a;
        state.duelB = b;
        playTap();
        renderDuelPart({ recordHistory: false, celebrate: false });
      }
      return;
    }

    if (event.target.closest('[data-copy-news]')) {
      playTap();
      await copyNewsToClipboard();
      return;
    }

    const reactBtn = event.target.closest('[data-react-player]');
    if (reactBtn) {
      const tag = reactBtn.dataset.reactPlayer;
      if (tag) {
        playTap();
        document.dispatchEvent(new CustomEvent('ms:react', { detail: tag }));
      }
      return;
    }

    if (event.target.closest('[data-copy-session]')) {
      playTap();
      const text = getLatestSessionCopyText();
      if (text) {
        try {
          await navigator.clipboard.writeText(text);
          showToast('Carrilla de la sesión copiada para WhatsApp.', 'success');
        } catch {
          window.prompt('Copia la carrilla de la sesión', text);
        }
      }
      return;
    }

    if (event.target.closest('[data-zoom-chart]')) {
      const dialog = document.getElementById('chart-zoom-dialog');
      if (dialog) {
        dialog.showModal();
        renderZoomChartIfOpen();
      }
      return;
    }

    if (event.target.closest('[data-open-squad-photo]')) {
      document.getElementById('squad-photo-dialog')?.showModal();
    }
  });

  // Accesibilidad por teclado en elementos no-<button> con [data-open-profile] (avatares, scatter SVG)
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target.closest?.('[data-open-profile]');
    if (!target || target.tagName === 'BUTTON' || target.tagName === 'A') return;
    event.preventDefault();
    const tag = target.dataset.openProfile;
    if (tag) {
      playTap();
      router?.navigate({ view: 'jugador', gamertag: tag });
    }
  });
}

/* ==========================================================================
 * Inicialización
 * ========================================================================== */

async function init() {
  state.airdropOpened = readSessionAirdrop();
  state.duelHistory = readDuelHistory();

  atmosphere = initAtmosphere();
  initAdminMode();
  setupDialogLightDismissFallback();
  setupSortableTable();
  setupEvents();
  initLeague(state,showToast);
  initCarrilla(state, showToast);
  import('./social.js?v=fase2').then(m => m.initSocial(fetchAndApplyLive));
  setupHolographicTilt();
  await initGroupPhoto();

  router = initRouter({
    getRoster: () => state.data?.resumenActual || ROSTER,
    onRoute: (route) => {
      state.route = route;
      renderLeague(state);
      if(route.view==='duelo'){
        if(route.a && route.b){state.duelA=route.a;state.duelB=route.b;}
        if(state.data)renderDuelPart();
      }
      if (route.view === 'stats' && route.subTab) {
        state.statsSubTab = route.subTab;
      }
      syncActiveView();
      if (route.notFound) {
        showToast('No se encontró ese integrante; regresaste a Inicio.', 'info');
      }
      if (state.data) {
        renderDossierIfActive();
        if (route.view === 'stats' && state.statsSubTab === 'evolucion') {
          renderEvolutionPart();
        }
      }
    },
  });

  // Arranque cache-first sin flash de datos demo
  const cached = readCachedPayload();
  if (cached) {
    state.data = cached;
    state.statusMode = 'syncing';
    applyPeriodPreset('7d');
    renderSkeletons(false);
    renderAll({ animateInicio: true });
  } else {
    state.statusMode = 'loading';
    renderSkeletons(true);
  }

  await fetchAndApplyLive({ isManual: false });
}

init();
