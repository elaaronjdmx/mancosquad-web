/**
 * Celebración "Winner Winner Chicken Dinner" + motor de partículas (confeti y chispas).
 * Respeta `prefers-reduced-motion` y solo muestra jugadores reales con `deltaWins > 0`.
 */

import { renderAvatarHtml } from './avatars.js';

let activeRafId = null;
let activeResizeHandler = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Lanza confeti + chispas radiales luminosas en `#confetti-canvas`.
 * @param {object} [opts]
 * @param {Element|null} [opts.originEl] Elemento desde el cual estallan las chispas radiales.
 * @param {'gold'|'airdrop'} [opts.theme] Paleta de partículas.
 * @param {number} [opts.confettiCount]
 * @param {number} [opts.sparkCount]
 * @param {number} [opts.durationMs]
 */
export function launchCelebrationBurst({
  originEl = null,
  theme = 'gold',
  confettiCount = 72,
  sparkCount = 42,
  durationMs = 3000,
} = {}) {
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.getElementById('confetti-canvas');
  if (reduceMotion || !canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (activeRafId !== null) {
    window.cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }
  if (activeResizeHandler) {
    window.removeEventListener('resize', activeResizeHandler);
    activeResizeHandler = null;
  }

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const clearCanvas = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  activeResizeHandler = () => {
    clearCanvas();
    resize();
  };
  window.addEventListener('resize', activeResizeHandler, { passive: true });

  const palettes = {
    gold: ['#f2cf66', '#d4af37', '#38bdf8', '#f8fafc', '#34d399'],
    airdrop: ['#ef4444', '#f2cf66', '#38bdf8', '#f8fafc', '#f59e0b'],
  };
  const colors = palettes[theme] || palettes.gold;

  const w = window.innerWidth;
  const h = window.innerHeight;

  // Origen de las chispas radiales (botón Celebrar / caja Airdrop o centro superior)
  let ox = w * 0.5;
  let oy = h * 0.35;
  if (originEl && typeof originEl.getBoundingClientRect === 'function') {
    const rect = originEl.getBoundingClientRect();
    ox = rect.left + rect.width / 2;
    oy = rect.top + rect.height / 2;
  }

  const pieces = Array.from({ length: confettiCount }, (_, idx) => ({
    x: w * ((idx + 0.5) / confettiCount) + (Math.random() - 0.5) * 44,
    y: -18 - Math.random() * (h * 0.38),
    vx: (Math.random() - 0.5) * 2.5,
    vy: 2.5 + Math.random() * 3.8,
    size: 5 + Math.random() * 6,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.18,
    color: colors[idx % colors.length],
  }));

  const sparks = Array.from({ length: sparkCount }, (_, idx) => {
    const angle = (Math.PI * 2 * idx) / sparkCount + (Math.random() - 0.5) * 0.28;
    const speed = 2.8 + Math.random() * 7.2;
    return {
      x: ox,
      y: oy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.2,
      radius: 2 + Math.random() * 3.2,
      color: colors[idx % colors.length],
      life: 0.42 + Math.random() * 0.28,
    };
  });

  const start = performance.now();

  const tick = (now) => {
    const elapsed = now - start;
    const progress = elapsed / durationMs;
    clearCanvas();

    if (progress >= 1) {
      if (activeResizeHandler) {
        window.removeEventListener('resize', activeResizeHandler);
        activeResizeHandler = null;
      }
      activeRafId = null;
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Chispas radiales desde el origen
    for (const s of sparks) {
      if (progress < s.life) {
        const sp = progress / s.life;
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.965;
        s.vy = s.vy * 0.965 + 0.14;

        ctx.globalAlpha = Math.max(0, 1 - sp);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * (1 - sp * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Confeti cayendo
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
 * Alias de compatibilidad.
 */
export function launchConfetti(opts = {}) {
  return launchCelebrationBurst(opts);
}

/**
 * Renderiza el banner "Winner Winner Chicken Dinner" cuando alguien sumó wins en el corte.
 */
export function renderChickenDinnerBanner(
  winners,
  { snapshotKey = '', periodLabel = '', onCelebrate = null, autoBurst = true } = {}
) {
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
        <button
          type="button"
          class="chicken-winner-chip"
          data-open-profile="${escapeHtml(w.gamertag)}"
          aria-label="Ver expediente de ${escapeHtml(w.nickname)}"
        >
          ${renderAvatarHtml(w.gamertag, { size: 'xs', tier: w.curr.rankTier })}
          <strong>${escapeHtml(w.nickname)}</strong>
          <span class="chicken-win-plus">+${w.deltaWins} ${w.deltaWins === 1 ? 'Win' : 'Wins'}</span>
        </button>
      `
    )
    .join('');

  const periodCopy = periodLabel ? `en ${escapeHtml(periodLabel)}:` : 'en el periodo activo:';
  banner.innerHTML = `
    <div class="chicken-banner-inner">
      <div class="chicken-banner-copy">
        <span class="chicken-eyebrow">🍗 Winner Winner Chicken Dinner</span>
        <p>
          <strong>${totalNewWins === 1 ? '1 nueva victoria individual' : `${totalNewWins} nuevas victorias individuales`}</strong>
          ${periodCopy}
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

  const celebrateBtn = banner.querySelector('#celebrate-wins-btn');
  celebrateBtn?.addEventListener('click', () => {
    launchCelebrationBurst({ originEl: celebrateBtn, theme: 'gold' });
    onCelebrate?.();
  });

  if (!autoBurst) return;

  // Auto-confeti una sola vez por corte en la sesión actual
  const seenKey = `mancosquad_confetti_${snapshotKey || 'default'}`;
  try {
    if (!window.sessionStorage.getItem(seenKey)) {
      window.sessionStorage.setItem(seenKey, '1');
      launchCelebrationBurst({ originEl: celebrateBtn, theme: 'gold', sparkCount: 28 });
    }
  } catch {
    // ignorar si sessionStorage no está disponible
  }
}
