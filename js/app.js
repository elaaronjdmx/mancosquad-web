/**
 * Orquestador principal de MANCOSQUAD PUBG Xbox Ranked Web.
 */

import { initAtmosphere } from './atmosphere.js';
import { initGroupPhoto, renderCalibrationModalBody } from './avatars.js';
import { renderDeltaChart, renderProgressChart } from './charts.js';
import { CLAN_CONFIG, getActiveEndpointUrl } from './config.js';
import {
  computeWeeklyEvolution,
  computeWeeklyHighlights,
  fetchClanData,
  normalizePayload,
} from './data.js';
import { FALLBACK_DATA } from './fallback-data.js';
import {
  renderEvolutionControls,
  renderEvolutionTable,
  renderFullStatsTable,
  renderHeroMeta,
  renderHighlights,
  renderMobileEvoCards,
  renderMobileStatsCards,
  renderRankings,
  renderTierPanel,
} from './render.js';

const ADMIN_STORAGE_KEY = 'mancosquad_admin';

const state = {
  data: normalizePayload(FALLBACK_DATA, { isDemoFallback: true }),
  fromDate: '',
  toDate: '',
  chartMetric: 'rp',
  hiddenPlayers: new Set(),
  mobileSortKey: 'rp',
  mobileSortDir: 'desc',
  isLoading: false,
  isAdmin: false,
};

const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

function selectDefaultSnapshots(snapshots) {
  if (!snapshots || snapshots.length === 0) {
    state.fromDate = '';
    state.toDate = '';
    return;
  }
  state.toDate = snapshots[snapshots.length - 1];
  state.fromDate = snapshots.length >= 2 ? snapshots[snapshots.length - 2] : snapshots[0];
}

function renderAll() {
  const { data } = state;
  const evolutionRows = computeWeeklyEvolution(
    data.historialSemanal,
    state.fromDate,
    state.toDate,
    data.resumenActual
  );
  const highlights = computeWeeklyHighlights(data.resumenActual, evolutionRows);

  renderHeroMeta(data);
  renderRankings(data.resumenActual);
  renderTierPanel(data.resumenActual);
  renderFullStatsTable(data.resumenActual);
  renderMobileStatsCards(data.resumenActual, state.mobileSortKey, state.mobileSortDir);
  renderEvolutionControls(data.snapshots, state.fromDate, state.toDate);
  renderEvolutionTable(evolutionRows);
  renderMobileEvoCards(evolutionRows);
  renderHighlights(highlights);
  renderCharts(evolutionRows);
}

function renderCharts(evolutionRows) {
  const evo =
    evolutionRows ||
    computeWeeklyEvolution(
      state.data.historialSemanal,
      state.fromDate,
      state.toDate,
      state.data.resumenActual
    );
  const layout = document.getElementById('charts-layout');
  const progressCard = document.getElementById('progress-chart-card');
  const progressContainer = document.getElementById('progress-chart-container');
  const deltaSubtitle = document.getElementById('delta-chart-subtitle');
  const deltaContainer = document.getElementById('delta-chart-container');

  // Con menos de 3 cortes semanales, ocultar gráfica de líneas y destacar las barras de cambio
  const showLineChart = state.data.snapshots.length >= 3;

  if (progressCard) {
    progressCard.hidden = !showLineChart;
  }
  if (layout) {
    layout.classList.toggle('charts-layout--single', !showLineChart);
  }
  if (deltaSubtitle) {
    deltaSubtitle.textContent = showLineChart
      ? 'Deltas entre los cortes seleccionados'
      : 'Mostrando variación entre cortes (la gráfica de líneas se activa al registrar 3 o más cortes semanales)';
  }

  if (showLineChart && progressContainer) {
    renderProgressChart(progressContainer, {
      history: state.data.historialSemanal,
      snapshots: state.data.snapshots,
      metricKey: state.chartMetric,
      hiddenSet: state.hiddenPlayers,
    });
    bindLegendToggles(progressContainer);
  }

  if (deltaContainer) {
    renderDeltaChart(deltaContainer, {
      evolutionRows: evo,
      metricKey: state.chartMetric,
    });
  }
}

function bindLegendToggles(container) {
  container.querySelectorAll('[data-toggle-player]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.togglePlayer;
      if (!key) return;
      if (state.hiddenPlayers.has(key)) {
        state.hiddenPlayers.delete(key);
      } else {
        state.hiddenPlayers.add(key);
      }
      renderCharts();
    });
  });
}

function setLoadingState(loading, message = '') {
  state.isLoading = loading;
  const refreshBtn = document.getElementById('refresh-btn');
  const statusEl = document.getElementById('app-status');

  if (refreshBtn) {
    refreshBtn.disabled = loading;
    refreshBtn.classList.toggle('is-loading', loading);
    const label = refreshBtn.querySelector('.btn-label');
    if (label) {
      label.textContent = loading ? 'Actualizando…' : 'Recargar datos';
    }
  }

  if (statusEl && message) {
    statusEl.textContent = message;
  }
}

async function loadDataFromEndpoint({ silentIfEmpty = false } = {}) {
  const endpoint = getActiveEndpointUrl();
  if (!endpoint) {
    if (!silentIfEmpty) {
      setLoadingState(false, 'No hay URL de Apps Script configurada. Mostrando datos de demostración.');
      openEndpointDialog();
    }
    return false;
  }

  setLoadingState(true, 'Consultando Google Sheets en vivo…');
  try {
    const liveData = await fetchClanData(endpoint);
    state.data = liveData;
    selectDefaultSnapshots(liveData.snapshots);
    renderAll();
    setLoadingState(
      false,
      `Datos actualizados desde Google Sheets (${liveData.resumenActual.length} jugadores).`
    );
    return true;
  } catch (err) {
    const msg = err && err.message ? err.message : 'Error desconocido al consultar el endpoint.';
    setLoadingState(false, `No se pudo cargar en vivo: ${msg}`);
    showToast(`Error al conectar: ${msg}`, 'error');
    return false;
  }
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
  }, 4800);
}

/* ==========================================================================
 * Ordenamiento accesible de la tabla completa (Invoker Commands + fallback)
 * ========================================================================== */

function setupSortableTable() {
  const table = document.getElementById('full-stats-table');
  const tbody = table?.querySelector('tbody');
  const status = document.getElementById('table-sort-status');
  if (!table || !tbody) return;

  const reorderRows = (orderedRows) => {
    const apply = () => {
      if (typeof tbody.moveBefore === 'function') {
        for (const row of orderedRows) {
          tbody.moveBefore(row, null);
        }
      } else {
        for (const row of orderedRows) {
          tbody.appendChild(row);
        }
      }
    };

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduceMotion && typeof table.startViewTransition === 'function') {
      table.startViewTransition(apply);
    } else {
      apply();
    }
  };

  const sortBy = (button) => {
    const th = button.closest('th');
    if (!th) return;

    const currentSort = th.getAttribute('aria-sort');
    const isNumeric = th.dataset.type === 'number';
    let direction;
    if (!currentSort) {
      direction = isNumeric ? 'descending' : 'ascending';
    } else {
      direction = currentSort === 'ascending' ? 'descending' : 'ascending';
    }

    for (const header of table.tHead.rows[0].cells) {
      header.removeAttribute('aria-sort');
    }
    th.setAttribute('aria-sort', direction);

    const colIdx = th.cellIndex;
    const factor = direction === 'ascending' ? 1 : -1;
    const rows = [...tbody.rows];
    const readValue = (row) => {
      const cell = row.cells[colIdx];
      return cell?.dataset.value ?? cell?.textContent.trim() ?? '';
    };

    const keyed = rows.map((row) => ({ row, val: readValue(row) }));
    keyed.sort((a, b) => {
      if (isNumeric) {
        return factor * (Number(a.val) - Number(b.val));
      }
      return factor * collator.compare(String(a.val), String(b.val));
    });

    reorderRows(keyed.map((item) => item.row));

    if (status) {
      const dirLabel = direction === 'ascending' ? 'ascendente' : 'descendente';
      status.textContent = `Tabla ordenada por ${button.textContent.trim()}, ${dirLabel}, ${rows.length} jugadores.`;
    }
  };

  table.addEventListener('command', (event) => {
    if (event.command === '--sort' && event.source) {
      sortBy(event.source);
    }
  });

  // Fallback para navegadores sin Invoker Commands (evita doble sort en navegadores compatibles)
  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    for (const button of table.tHead.querySelectorAll('button[command="--sort"]')) {
      button.addEventListener('click', () => sortBy(button));
    }
  }
}

/* ==========================================================================
 * Modales nativos (<dialog>)
 * ========================================================================== */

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
  renderCalibrationModalBody(body, () => {
    // Re-render ligero al mover los sliders
    renderRankings(state.data.resumenActual);
    renderTierPanel(state.data.resumenActual);
    renderFullStatsTable(state.data.resumenActual);
    renderMobileStatsCards(state.data.resumenActual, state.mobileSortKey, state.mobileSortDir);
    const evo = computeWeeklyEvolution(
      state.data.historialSemanal,
      state.fromDate,
      state.toDate,
      state.data.resumenActual
    );
    renderEvolutionTable(evo);
    renderMobileEvoCards(evo);
    renderHighlights(computeWeeklyHighlights(state.data.resumenActual, evo));
  });
  dialog.showModal();
}

function setupControls() {
  document.getElementById('refresh-btn')?.addEventListener('click', () => {
    loadDataFromEndpoint({ silentIfEmpty: false });
  });

  document.querySelectorAll('[data-open-endpoint]').forEach((btn) => {
    btn.addEventListener('click', openEndpointDialog);
  });

  document.querySelectorAll('[data-open-avatars]').forEach((btn) => {
    btn.addEventListener('click', openAvatarDialog);
  });

  // Cerrar modales con botón o clic en backdrop
  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => dialog.close());
    });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        dialog.close();
      }
    });
  });

  // Guardar y probar URL del endpoint
  const endpointForm = document.getElementById('endpoint-form');
  endpointForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = document.getElementById('endpoint-url-input');
    const feedback = document.getElementById('endpoint-feedback');
    const submitBtn = endpointForm.querySelector('button[type="submit"]');
    const url = (input?.value || '').trim();

    if (!url) {
      try {
        window.localStorage.removeItem(CLAN_CONFIG.storageKeys.endpointUrl);
      } catch {
        // ignorar
      }
      state.data = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
      selectDefaultSnapshots(state.data.snapshots);
      renderAll();
      feedback.textContent = 'Se limpió la URL. Volviendo a datos de demostración.';
      showToast('Modo demostración activado.', 'info');
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    feedback.textContent = 'Probando conexión con Google Apps Script…';

    try {
      const liveData = await fetchClanData(url);
      try {
        window.localStorage.setItem(CLAN_CONFIG.storageKeys.endpointUrl, url);
      } catch {
        // ignorar
      }
      state.data = liveData;
      selectDefaultSnapshots(liveData.snapshots);
      renderAll();
      feedback.textContent = `¡Conexión exitosa! ${liveData.resumenActual.length} jugadores cargados.`;
      showToast('Google Sheet conectado en vivo.', 'success');
      document.getElementById('endpoint-dialog')?.close();
    } catch (err) {
      feedback.textContent = err && err.message ? err.message : 'No se pudo conectar con la URL.';
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  // Selectores de cortes de evolución semanal
  document.getElementById('evo-from-select')?.addEventListener('change', (e) => {
    state.fromDate = e.target.value;
    const evo = computeWeeklyEvolution(
      state.data.historialSemanal,
      state.fromDate,
      state.toDate,
      state.data.resumenActual
    );
    renderEvolutionControls(state.data.snapshots, state.fromDate, state.toDate);
    renderEvolutionTable(evo);
    renderMobileEvoCards(evo);
    renderHighlights(computeWeeklyHighlights(state.data.resumenActual, evo));
    renderCharts(evo);
  });

  document.getElementById('evo-to-select')?.addEventListener('change', (e) => {
    state.toDate = e.target.value;
    const evo = computeWeeklyEvolution(
      state.data.historialSemanal,
      state.fromDate,
      state.toDate,
      state.data.resumenActual
    );
    renderEvolutionControls(state.data.snapshots, state.fromDate, state.toDate);
    renderEvolutionTable(evo);
    renderMobileEvoCards(evo);
    renderHighlights(computeWeeklyHighlights(state.data.resumenActual, evo));
    renderCharts(evo);
  });

  // Pestañas de métrica en gráficas
  document.querySelectorAll('[data-chart-metric]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const metric = btn.dataset.chartMetric;
      if (!metric) return;
      state.chartMetric = metric;
      document.querySelectorAll('[data-chart-metric]').forEach((b) => {
        const active = b.dataset.chartMetric === metric;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      renderCharts();
    });
  });

  // Copiar snippet doGet del modal de ayuda (opcional)
  document.getElementById('reset-demo-btn')?.addEventListener('click', () => {
    try {
      window.localStorage.removeItem(CLAN_CONFIG.storageKeys.endpointUrl);
    } catch {
      // ignorar
    }
    state.data = normalizePayload(FALLBACK_DATA, { isDemoFallback: true });
    selectDefaultSnapshots(state.data.snapshots);
    renderAll();
    document.getElementById('endpoint-dialog')?.close();
    showToast('Volviste a los datos locales de demostración.', 'info');
  });
}

/* ==========================================================================
 * Modo Admin oculto (?admin=1 o 5 toques rápidos en el emblema del Hero)
 * ========================================================================== */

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
    try {
      window.localStorage.setItem(ADMIN_STORAGE_KEY, '1');
    } catch {
      // ignorar
    }
  } else if (urlAdmin === '0') {
    state.isAdmin = false;
    try {
      window.localStorage.removeItem(ADMIN_STORAGE_KEY);
    } catch {
      // ignorar
    }
  } else {
    try {
      state.isAdmin = window.localStorage.getItem(ADMIN_STORAGE_KEY) === '1';
    } catch {
      state.isAdmin = false;
    }
  }

  applyAdminVisibility();

  // Acceso oculto: 5 toques/clics rápidos (< 2.5s) en el emblema del Hero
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
          if (state.isAdmin) {
            window.localStorage.setItem(ADMIN_STORAGE_KEY, '1');
          } else {
            window.localStorage.removeItem(ADMIN_STORAGE_KEY);
          }
        } catch {
          // ignorar
        }
        applyAdminVisibility();
        showToast(
          state.isAdmin ? 'Modo administrador activado.' : 'Modo administrador desactivado.',
          'info'
        );
      }
    });
  }
}

/* ==========================================================================
 * Controles de ordenamiento móvil (< 768px)
 * ========================================================================== */

function setupMobileSortControls() {
  const select = document.getElementById('mobile-sort-select');
  const dirBtn = document.getElementById('mobile-sort-dir-btn');

  const updateDirLabel = () => {
    if (!dirBtn) return;
    const isDesc = state.mobileSortDir === 'desc';
    dirBtn.setAttribute('aria-pressed', String(!isDesc));
    dirBtn.textContent = isDesc ? '↓ Mayor' : '↑ Menor';
  };

  select?.addEventListener('change', () => {
    state.mobileSortKey = select.value || 'rp';
    state.mobileSortDir = state.mobileSortKey === 'nickname' ? 'asc' : 'desc';
    updateDirLabel();
    renderMobileStatsCards(state.data.resumenActual, state.mobileSortKey, state.mobileSortDir);
  });

  dirBtn?.addEventListener('click', () => {
    state.mobileSortDir = state.mobileSortDir === 'desc' ? 'asc' : 'desc';
    updateDirLabel();
    renderMobileStatsCards(state.data.resumenActual, state.mobileSortKey, state.mobileSortDir);
  });

  updateDirLabel();
}

/* ==========================================================================
 * Resaltado de sección activa en nav superior e inferior
 * ========================================================================== */

function setupActiveNavObserver() {
  const sectionIds = ['top', 'rankings', 'divisiones', 'evolucion', 'destacados'];
  const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);
  if (sections.length === 0 || typeof IntersectionObserver !== 'function') return;

  const navLinks = [...document.querySelectorAll('.bottom-nav a, .topbar-nav a')];
  const setActive = (id) => {
    const targetHash = `#${id}`;
    navLinks.forEach((link) => {
      if (link.getAttribute('href') === targetHash) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  setActive('top');

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
      if (visible[0]?.target?.id) {
        setActive(visible[0].target.id);
      }
    },
    { rootMargin: '-18% 0px -55% 0px', threshold: [0.05, 0.25, 0.6] }
  );

  sections.forEach((sec) => observer.observe(sec));
}

async function init() {
  selectDefaultSnapshots(state.data.snapshots);
  initAtmosphere();
  initAdminMode();
  setupSortableTable();
  setupMobileSortControls();
  setupControls();
  setupActiveNavObserver();
  await initGroupPhoto();
  renderAll();

  // Lectura automática al abrir si ya hay un endpoint configurado
  await loadDataFromEndpoint({ silentIfEmpty: true });
}

init();
