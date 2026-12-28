/**
 * Controlador de ambiente cinematográfico táctico MANCOSQUAD 2.0:
 *  - Pausa animaciones fuera de pantalla (`IntersectionObserver`) y en pestaña oculta (`visibilitychange`).
 *  - Encoge la Zona Azul al hacer scroll (fallback si no hay `animation-timeline: scroll()`).
 *  - Genera hasta 14 partículas ambientales sutiles en la portada.
 *  - Animación count-up breve (~450 ms) para métricas clave respetando `prefers-reduced-motion`.
 */

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

export function initAtmosphere() {
  const hero = document.getElementById('view-inicio');
  const heroScene = document.getElementById('hero-scene');
  const backdrop = document.getElementById('pubg-backdrop');
  const particlesLayer = document.getElementById('hero-particles');

  // Partículas ambientales sutiles (máx. 14 nodos CSS)
  if (particlesLayer && particlesLayer.childElementCount === 0) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 12; i++) {
      const p = document.createElement('span');
      p.className = 'ambient-spark';
      p.style.setProperty('--spark-x', `${(i * 8.3 + 4) % 96}%`);
      p.style.setProperty('--spark-y', `${20 + ((i * 19) % 68)}%`);
      p.style.setProperty('--spark-size', `${2 + (i % 3)}px`);
      p.style.setProperty('--spark-delay', `${-(i * 1.1).toFixed(1)}s`);
      p.style.setProperty('--spark-dur', `${7 + (i % 5) * 1.6}s`);
      frag.appendChild(p);
    }
    particlesLayer.appendChild(frag);
  }

  let heroVisible = true;
  let pageVisible = !document.hidden;

  const syncPlayState = () => {
    const pauseHero = !heroVisible || !pageVisible || Boolean(hero?.hidden);
    heroScene?.classList.toggle('is-paused', pauseHero);
    backdrop?.classList.toggle('is-paused', !pageVisible);
  };

  if (hero && heroScene && typeof IntersectionObserver === 'function') {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          heroVisible = entry.isIntersecting;
          syncPlayState();
        });
      },
      { threshold: 0.01 }
    );
    observer.observe(hero);
  }

  document.addEventListener('visibilitychange', () => {
    pageVisible = !document.hidden;
    syncPlayState();
  });

  syncPlayState();

  const supportsScrollTimeline =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('animation-timeline', 'scroll()');

  if (backdrop && !supportsScrollTimeline) {
    const reduceMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let rafId = null;

    const updateZoneProgress = () => {
      rafId = null;
      if (reduceMotionQuery?.matches) {
        backdrop.style.setProperty('--bz-scroll-progress', '0.25');
        return;
      }
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const progress = clamp(window.scrollY / maxScroll, 0, 1);
      backdrop.style.setProperty('--bz-scroll-progress', progress.toFixed(4));
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateZoneProgress);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    reduceMotionQuery?.addEventListener?.('change', updateZoneProgress);
    updateZoneProgress();
  }

  return { syncPlayState };
}

/**
 * Anima brevemente (~450 ms) valores numéricos marcados con `data-count-to`.
 */
export function animateCountUp(root, durationMs = 450) {
  if (!root) return;
  const targets = [...root.querySelectorAll('[data-count-to]')];
  if (targets.length === 0) return;

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const formatValue = (el, val) => {
    const decimals = Number(el.dataset.countDecimals || 0);
    const suffix = el.dataset.countSuffix || '';
    const useLocale = el.dataset.countLocale === '1';
    if (decimals > 0) {
      return `${val.toFixed(decimals)}${suffix}`;
    }
    const rounded = Math.round(val);
    return `${useLocale ? rounded.toLocaleString('es-MX') : String(rounded)}${suffix}`;
  };

  if (reduceMotion) {
    targets.forEach((el) => {
      const target = Number(el.dataset.countTo);
      if (Number.isFinite(target)) el.textContent = formatValue(el, target);
    });
    return;
  }

  const start = performance.now();
  const step = (now) => {
    const t = clamp((now - start) / durationMs, 0, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    targets.forEach((el) => {
      const target = Number(el.dataset.countTo);
      if (Number.isFinite(target)) {
        el.textContent = formatValue(el, target * eased);
      }
    });
    if (t < 1) {
      window.requestAnimationFrame(step);
    }
  };
  window.requestAnimationFrame(step);
}
