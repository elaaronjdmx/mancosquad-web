/**
 * Celebración "Winner Winner Chicken Dinner" + confeti en canvas (Fase 3).
 * Respeta `prefers-reduced-motion` y solo muestra jugadores reales con `deltaWins > 0`.
 */

import { renderAvatarHtml } from './avatars.js';

let activeRafId = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Lanza confeti dorado/azul/blanco durante `durationMs` y limpia el canvas al finalizar.
 */
export function launchConfetti({ durationMs = 3400 } = {}) {
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.getElementById('confetti-canvas');
  if (reduceMotion || !canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (activeRafId !== null) {
    window.cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const colors = ['#f2cf66', '#d4af37', '#38bdf8', '#f8fafc', '#34d399'];
  const w = window.innerWidth;
  const h = window.innerHeight;
  const pieces = Array.from({ length: 78 }, (_, idx) => ({
    x: (w * ((idx + 0.5) / 78)) + (Math.random() - 0.5) * 40,
    y: -20 - Math.random() * (h * 0.45),
    vx: (Math.random() - 0.5) * 2.4,
    vy: 2.6 + Math.random() * 3.8,
    size: 5 + Math.random() * 6,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.18,
    color: colors[idx % colors.length],
  }));

  const clearCanvas = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const onResize = () => {
    clearCanvas();
    resize();
  };
  window.addEventListener('resize', onResize, { passive: true });

  const start = performance.now();

  const tick = (now) => {
    const elapsed = now - start;
    const progress = elapsed / durationMs;
    clearCanvas();

    if (progress >= 1) {
      window.removeEventListener('resize', onResize);
      activeRafId = null;
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const fade = progress > 0.72 ? Math.max(0, 1 - (progress - 0.72) / 0.28) : 1;
    ctx.globalAlpha = fade;

    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.045;
      p.rot += p.vrot;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.62);
      ctx.restore();
    }

    ctx.globalAlpha = 1;
    activeRafId = window.requestAnimationFrame(tick);
  };

  activeRafId = window.requestAnimationFrame(tick);
}

/**
 * Renderiza el banner "Winner Winner Chicken Dinner" cuando alguien sumó wins en el corte.
 */
export function renderChickenDinnerBanner(winners, { snapshotKey = '', onCelebrate = null } = {}) {
  const banner = document.getElementById('chicken-dinner-banner');
  if (!banner) return;

  if (!winners || winners.length === 0) {
    banner.hidden = true;
    banner.innerHTML = '';
    return;
  }

  const totalNewWins = winners.reduce((acc, w) => acc + (Number(w.deltaWins) || 0), 0);
  const avatarsHtml = winners
    .map(
      (w) => `
        <span class="chicken-winner-chip">
          ${renderAvatarHtml(w.gamertag, { size: 'xs', tier: w.curr.rankTier })}
          <strong>${escapeHtml(w.nickname)}</strong>
          <span class="chicken-win-plus">+${w.deltaWins} ${w.deltaWins === 1 ? 'Win' : 'Wins'}</span>
        </span>
      `
    )
    .join('');

  banner.innerHTML = `
    <div class="chicken-banner-inner">
      <div class="chicken-banner-copy">
        <span class="chicken-eyebrow">🍗 Winner Winner Chicken Dinner</span>
        <p>
          <strong>${totalNewWins === 1 ? '1 nueva victoria' : `${totalNewWins} nuevas victorias`}</strong>
          en el último corte semanal:
        </p>
        <div class="chicken-winners-row">${avatarsHtml}</div>
      </div>
      <button type="button" class="btn btn--primary" id="celebrate-wins-btn">
        <span aria-hidden="true">🎉</span>
        <span>Celebrar</span>
      </button>
    </div>
  `;
  banner.hidden = false;

  banner.querySelector('#celebrate-wins-btn')?.addEventListener('click', () => {
    launchConfetti();
    onCelebrate?.();
  });

  // Auto-confeti una sola vez por corte en la sesión actual
  const seenKey = `mancosquad_confetti_${snapshotKey || 'default'}`;
  try {
    if (!window.sessionStorage.getItem(seenKey)) {
      window.sessionStorage.setItem(seenKey, '1');
      launchConfetti();
    }
  } catch {
    // ignorar si sessionStorage no está disponible
  }
}
