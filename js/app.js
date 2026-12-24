/**
 * Orquestador principal de MANCOSQUAD PUBG Xbox Ranked Web.
 */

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
  renderRankings,
  renderTierPanel,
} from './render.js';

const state = {
  data: normalizePayload(FALLBACK_DATA, { isDemoFallback: true }),
  fromDate: '',
  toDate: '',
  chartMetric: 'rp',
  hiddenPlayers: new Set(),
  isLoading: false,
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
  const evolutionRows = computeWeeklyEvolution(data.historialSemanal, state.fromDate, state.toDate);
  const highlights = computeWeeklyHighlights(data.resumenActual, evolutionRows);

  renderHeroMeta(data);
  renderRankings(data.resumenActual);
  renderTierPanel(data.resumenActual);
  renderFullStatsTable(data.resumenActual);
  renderEvolutionControls(data.snapshots, state.fromDate, state.toDate);
  renderEvolutionTable(evolutionRows);
  renderHighlights(highlights);
  renderCharts(evolutionRows);
}

function renderCharts(evolutionRows) {
  const evo =
    evolutionRows ||
    computeWeeklyEvolution(state.data.historialSemanal, state.fromDate, state.toDate);
  const progressContainer = document.getElementById('progress-chart-container');
  const deltaContainer = document.getElementById('delta-chart-container');

  if (progressContainer) {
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
    const evo = computeWeeklyEvolution(state.data.historialSemanal, state.fromDate, state.toDate);
    renderEvolutionTable(evo);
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
    const evo = computeWeeklyEvolution(state.data.historialSemanal, state.fromDate, state.toDate);
    renderEvolutionControls(state.data.snapshots, state.fromDate, state.toDate);
    renderEvolutionTable(evo);
    renderHighlights(computeWeeklyHighlights(state.data.resumenActual, evo));
    renderCharts(evo);
  });

  document.getElementById('evo-to-select')?.addEventListener('change', (e) => {
    state.toDate = e.target.value;
    const evo = computeWeeklyEvolution(state.data.historialSemanal, state.fromDate, state.toDate);
    renderEvolutionControls(state.data.snapshots, state.fromDate, state.toDate);
    renderEvolutionTable(evo);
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

async function init() {
  selectDefaultSnapshots(state.data.snapshots);
  setupSortableTable();
  setupControls();
  await initGroupPhoto();
  renderAll();

  // Lectura automática al abrir si ya hay un endpoint configurado
  await loadDataFromEndpoint({ silentIfEmpty: true });
}

init();
