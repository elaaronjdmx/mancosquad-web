/**
 * Controlador de ambiente táctico PUBG (Fase 2):
 *  - Pausa las animaciones de la portada cuando `#top` sale de pantalla (IntersectionObserver).
 *  - Pausa las animaciones cuando la pestaña queda oculta (visibilitychange).
 *  - Fallback ligero en JS para encoger la Zona Azul al hacer scroll en navegadores
 *    sin soporte nativo para `animation-timeline: scroll()`.
 */

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

export function initAtmosphere() {
  const hero = document.getElementById('top');
  const heroScene = document.getElementById('hero-scene');
  const backdrop = document.getElementById('pubg-backdrop');

  let heroVisible = true;
  let pageVisible = !document.hidden;

  const syncPlayState = () => {
    const pauseHero = !heroVisible || !pageVisible;
    heroScene?.classList.toggle('is-paused', pauseHero);
    backdrop?.classList.toggle('is-paused', !pageVisible);
  };

  // 1. Pausar animaciones de portada cuando sale de pantalla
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

  // 2. Pausar cuando la pestaña no está activa
  document.addEventListener('visibilitychange', () => {
    pageVisible = !document.hidden;
    syncPlayState();
  });

  syncPlayState();
  initScrollReveals();

  // 3. Fallback de Zona Azul al hacer scroll solo si no hay `animation-timeline: scroll()`
  const supportsScrollTimeline =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('animation-timeline', 'scroll()');

  if (!backdrop || supportsScrollTimeline) {
    return;
  }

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

/**
 * Transiciones suaves de entrada al hacer scroll entre secciones.
 * Respeta `prefers-reduced-motion: reduce` y nunca deja secciones ocultas.
 */
export function initScrollReveals() {
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const sections = [...document.querySelectorAll('main .section')];
  if (sections.length === 0 || reduceMotion || typeof IntersectionObserver !== 'function') {
    return;
  }

  document.documentElement.classList.add('has-scroll-reveal');

  // Revelar de inmediato cualquier sección que ya esté dentro o cerca del viewport inicial
  const vh = window.innerHeight || 900;
  sections.forEach((sec) => {
    const rect = sec.getBoundingClientRect();
    if (rect.top < vh * 1.1) {
      sec.classList.add('is-revealed');
    }
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.01, rootMargin: '0px 0px 100px 0px' }
  );

  sections.forEach((sec) => {
    if (!sec.classList.contains('is-revealed')) {
      observer.observe(sec);
    }
  });

  const revealHashTarget = () => {
    const id = window.location.hash.replace(/^#/, '');
    if (!id) return;
    const targetIdx = sections.findIndex((s) => s.id === id);
    if (targetIdx === -1) return;
    for (let i = 0; i <= targetIdx; i++) {
      sections[i].classList.add('is-revealed');
      observer.unobserve(sections[i]);
    }
  };

  window.addEventListener('hashchange', revealHashTarget);
  revealHashTarget();
}
