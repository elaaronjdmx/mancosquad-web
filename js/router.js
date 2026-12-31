/**
 * Enrutador #hash ligero para MANCOSQUAD 2.0 (SPA sin dependencias ni recargas).
 * Compatible con rutas v1 y accesible mediante View Transitions + foco en encabezado.
 */

export const VIEWS = ['inicio', 'cartas', 'duelo', 'stats', 'premios', 'fama', 'liga', 'jugador'];
export const STATS_SUBTABS = ['tabla', 'carga', 'evolucion', 'partidas'];

const V1_REDIRECTS = {
  top: { view: 'inicio' },
  rankings: { view: 'inicio' },
  divisiones: { view: 'cartas' },
  'tabla-completa': { view: 'stats', subTab: 'tabla' },
  evolucion: { view: 'stats', subTab: 'evolucion' },
  destacados: { view: 'premios' },
};

/**
 * Parsea un hash `#...` a un objeto de ruta estructurado (100% puro).
 */
export function parseRoute(rawHash, roster = []) {
  const cleaned = String(rawHash || '').replace(/^#/, '').trim();
  if (!cleaned) {
    return { view: 'inicio' };
  }

  let decoded = cleaned;
  try {
    decoded = decodeURIComponent(cleaned);
  } catch {
    return { view: 'inicio' };
  }

  const parts = decoded.split('/').filter(Boolean);
  const head = (parts[0] || '').toLowerCase();

  if (Object.prototype.hasOwnProperty.call(V1_REDIRECTS, head)) {
    return { ...V1_REDIRECTS[head], redirectedFrom: head };
  }

  if (head === 'duelo' && parts.length === 3) {
    const [a,b] = parts.slice(1).map(tag => roster?.find(p => p.gamertag?.toLowerCase() === tag.toLowerCase()));
    if (a && b && a !== b) return {view:'duelo', a:a.gamertag, b:b.gamertag};
    return {view:'duelo'};
  }
  if (head === 'liga') return {view:'liga',args:parts.slice(1,7)};
  if (head === 'fama') return {view:'fama'};
  if (head === 'inicio' || head === 'cartas' || head === 'duelo' || head === 'premios') {
    return { view: head };
  }

  if (head === 'stats') {
    const sub = (parts[1] || 'tabla').toLowerCase();
    return { view: 'stats', subTab: STATS_SUBTABS.includes(sub) ? sub : 'tabla' };
  }

  if (head === 'jugador') {
    const targetTag = (parts[1] || '').trim().toLowerCase();
    const list = Array.isArray(roster) ? roster : [];
    const found = list.find((m) => String(m?.gamertag || '').toLowerCase() === targetTag);
    if (found) {
      return { view: 'jugador', gamertag: found.gamertag };
    }
    return { view: 'inicio', notFound: true };
  }

  return { view: 'inicio' };
}

/**
 * Construye el hash canónico para una ruta.
 */
export function buildRouteHash(route) {
  if (!route || !route.view) return '#inicio';
  if(route.view==='liga')return ['#liga',...(route.args||[]).map(encodeURIComponent)].join('/');
  if (route.view === 'duelo' && route.a && route.b) {
    return '#duelo/' + encodeURIComponent(route.a) + '/' + encodeURIComponent(route.b);
  }
  if (route.view === 'stats') {
    const sub = STATS_SUBTABS.includes(route.subTab) ? route.subTab : 'tabla';
    return sub === 'tabla' ? '#stats' : `#stats/${sub}`;
  }
  if (route.view === 'jugador' && route.gamertag) {
    return `#jugador/${encodeURIComponent(route.gamertag)}`;
  }
  if (VIEWS.includes(route.view) && route.view !== 'jugador') {
    return `#${route.view}`;
  }
  return '#inicio';
}

/**
 * Inicializa el router conectado al DOM del navegador.
 */
export function initRouter({ onRoute, getRoster } = {}) {
  let current = { view: 'inicio' };
  let previous = { view: 'inicio' };
  let isInitial = true;

  const applyView = (route, { fromUserNav = false, focusHeading = true } = {}) => {
    if (current.view !== 'jugador') {
      previous = { ...current };
    }
    current = { ...route };

    const updateDom = () => {
      onRoute?.(route, { isInitial, fromUserNav, previous });
      if (fromUserNav) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };

    const focusTargetHeading = () => {
      if (!focusHeading || isInitial) return;
      const viewEl = document.getElementById(`view-${route.view}`);
      const heading = viewEl?.querySelector('[data-view-heading]');
      if (heading && typeof heading.focus === 'function') {
        heading.focus({ preventScroll: true });
      }
    };

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!isInitial && !reduceMotion && typeof document.startViewTransition === 'function') {
      const transition = document.startViewTransition(updateDom);
      transition.finished.then(focusTargetHeading, focusTargetHeading);
    } else {
      updateDom();
      focusTargetHeading();
    }

    isInitial = false;
  };

  const handleHashChange = () => {
    const roster = typeof getRoster === 'function' ? getRoster() : [];
    const parsed = parseRoute(window.location.hash, roster);
    if (parsed.redirectedFrom || parsed.notFound) {
      const canonical = buildRouteHash(parsed);
      try {
        window.history.replaceState(null, '', canonical);
      } catch {
        // ignorar en contextos restringidos
      }
    }
    applyView(parsed, { fromUserNav: !isInitial, focusHeading: !isInitial });
  };

  const navigate = (route, { replace = false } = {}) => {
    const targetHash = buildRouteHash(route);
    if (replace) {
      try {
        window.history.replaceState(null, '', targetHash);
      } catch {
        window.location.hash = targetHash;
      }
      const roster = typeof getRoster === 'function' ? getRoster() : [];
      applyView(parseRoute(targetHash, roster), { fromUserNav: true, focusHeading: true });
      return;
    }

    if (window.location.hash === targetHash) {
      const roster = typeof getRoster === 'function' ? getRoster() : [];
      applyView(parseRoute(targetHash, roster), { fromUserNav: true, focusHeading: true });
      return;
    }
    window.location.hash = targetHash;
  };

  const goBack = () => {
    navigate(previous && previous.view !== 'jugador' ? previous : { view: 'inicio' });
  };

  window.addEventListener('hashchange', handleHashChange);
  handleHashChange();

  return {
    navigate,
    goBack,
    getCurrent: () => ({ ...current }),
    getPrevious: () => ({ ...previous }),
  };
}
