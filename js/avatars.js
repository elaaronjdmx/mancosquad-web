/**
 * Sistema de avatares circulares con recorte desde la foto grupal oficial
 * y fallback automático a emblema SVG táctico con iniciales.
 *
 * Orden oficial izquierda → derecha en la foto grupal:
 * Monito, Nady, Aarón, MickMars, Bubu, Joso, Jeketor
 */

import { CLAN_CONFIG, getMemberByGamertag, getRosterInPhotoOrder } from './config.js';
import { TIER_META } from './data.js';

let activePhotoUrl = null;
let avatarCrops = loadAvatarCrops();

function loadAvatarCrops() {
  const defaults = {};
  getRosterInPhotoOrder().forEach((member) => {
    defaults[member.gamertag.toLowerCase()] = { ...member.defaultCrop };
  });

  try {
    const raw = window.localStorage.getItem(CLAN_CONFIG.storageKeys.avatarCrops);
    if (!raw) return defaults;
    const saved = JSON.parse(raw);
    if (saved && typeof saved === 'object') {
      Object.keys(saved).forEach((key) => {
        const lower = key.toLowerCase();
        if (defaults[lower] && saved[key]) {
          defaults[lower] = {
            x: clamp(Number(saved[key].x ?? defaults[lower].x), 0, 100),
            y: clamp(Number(saved[key].y ?? defaults[lower].y), 0, 100),
            zoom: clamp(Number(saved[key].zoom ?? defaults[lower].zoom), 1, 6),
          };
        }
      });
    }
  } catch {
    // ignorar errores de localStorage
  }

  return defaults;
}

function saveAvatarCrops() {
  try {
    window.localStorage.setItem(CLAN_CONFIG.storageKeys.avatarCrops, JSON.stringify(avatarCrops));
  } catch {
    // cuota excedida o storage bloqueado
  }
}

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(val) ? val : min));
}

export function getPhotoUrl() {
  return activePhotoUrl;
}

export function getCropForGamertag(gamertag) {
  const member = getMemberByGamertag(gamertag);
  const key = member.gamertag.toLowerCase();
  return avatarCrops[key] || { ...member.defaultCrop };
}

export function setCropForGamertag(gamertag, crop) {
  const member = getMemberByGamertag(gamertag);
  const key = member.gamertag.toLowerCase();
  avatarCrops[key] = {
    x: clamp(Number(crop.x), 0, 100),
    y: clamp(Number(crop.y), 0, 100),
    zoom: clamp(Number(crop.zoom), 1, 6),
  };
  saveAvatarCrops();
}

export function setCustomPhotoDataUrl(dataUrl) {
  activePhotoUrl = dataUrl || null;
  try {
    if (dataUrl) {
      window.localStorage.setItem(CLAN_CONFIG.storageKeys.groupPhotoDataUrl, dataUrl);
    } else {
      window.localStorage.removeItem(CLAN_CONFIG.storageKeys.groupPhotoDataUrl);
    }
  } catch {
    // Si la foto es demasiado grande para localStorage, se mantiene en memoria para la sesión actual
  }
}

export function resetAvatarCalibration() {
  getRosterInPhotoOrder().forEach((member) => {
    avatarCrops[member.gamertag.toLowerCase()] = { ...member.defaultCrop };
  });
  saveAvatarCrops();
}

/**
 * Inicializa foto personalizada guardada en localStorage (si el usuario subió una nueva).
 * Si no existe foto personalizada, los avatares usan directamente `member.avatarPath`.
 */
export async function initGroupPhoto() {
  try {
    const saved = window.localStorage.getItem(CLAN_CONFIG.storageKeys.groupPhotoDataUrl);
    if (saved && saved.startsWith('data:image/')) {
      activePhotoUrl = saved;
      return activePhotoUrl;
    }
  } catch {
    // ignorar
  }

  activePhotoUrl = null;
  return null;
}

function escapeAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Genera el HTML del avatar circular para un jugador.
 * Usa recorte de la foto grupal si está disponible, o emblema SVG táctico con iniciales.
 */
export function renderAvatarHtml(
  gamertag,
  { size = 'md', tier = 'Gold', showRing = true, clickable = false } = {}
) {
  const member = getMemberByGamertag(gamertag);
  const tierMeta = TIER_META[tier] || TIER_META.Silver;
  const ringStyle = showRing ? `--avatar-ring: ${tierMeta.color};` : '';
  const sizeClass = `avatar--${size}`;
  const clickClass = clickable ? 'avatar--clickable' : '';
  const clickAttr = clickable ? ` data-open-profile="${escapeAttr(member.gamertag)}"` : '';
  const label = escapeAttr(`${member.nickname} (${member.gamertag})`);

  if (activePhotoUrl) {
    const crop = getCropForGamertag(member.gamertag);
    const bgSize = `${Math.round(crop.zoom * 100)}%`;
    const bgPos = `${crop.x}% ${crop.y}%`;
    const safeUrl = activePhotoUrl.replace(/'/g, '%27');
    return `
      <span
        class="avatar ${sizeClass} avatar--photo ${clickClass}"
        style="${ringStyle} background-image: url('${safeUrl}'); background-size: ${bgSize} auto; background-position: ${bgPos};"
        role="${clickable ? 'button' : 'img'}"
        ${clickable ? 'tabindex="0"' : ''}
        aria-label="${clickable ? `Ver expediente de ${label}` : label}"
        title="${label}"${clickAttr}
      ></span>
    `;
  }

  if (member.avatarPath) {
    return `
      <span
        class="avatar ${sizeClass} avatar--img ${clickClass}"
        style="${ringStyle}"
        title="${label}"${clickAttr}
        ${clickable ? `role="button" tabindex="0" aria-label="Ver expediente de ${label}"` : ''}
      >
        <img
          src="${escapeAttr(member.avatarPath)}"
          alt="${label}"
          width="48"
          height="48"
          loading="lazy"
          decoding="async"
        />
      </span>
    `;
  }

  // Fallback SVG táctico circular con iniciales y micro-casco sutil
  return `
    <span
      class="avatar ${sizeClass} avatar--emblem ${clickClass}"
      style="${ringStyle} --avatar-accent: ${member.chartColor};"
      role="${clickable ? 'button' : 'img'}"
      ${clickable ? 'tabindex="0"' : ''}
      aria-label="${clickable ? `Ver expediente de ${label}` : label}"
      title="${label}"${clickAttr}
    >
      <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id="av-bg-${member.photoIndex}" cx="35%" cy="25%" r="80%">
            <stop offset="0%" stop-color="${member.chartColor}" stop-opacity="0.30" />
            <stop offset="100%" stop-color="#0b1426" stop-opacity="1" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="url(#av-bg-${member.photoIndex})" />
        <path d="M18 46c3-7 8-10 14-10s11 3 14 10" fill="currentColor" opacity="0.12" />
        <circle cx="32" cy="32" r="24" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-dasharray="4 3" />
        <text x="32" y="37" text-anchor="middle" fill="#f8fafc" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="22" letter-spacing="1">${escapeAttr(member.initials)}</text>
      </svg>
    </span>
  `;
}

/**
 * Renderiza el contenido del modal de calibración de foto grupal.
 */
export function renderCalibrationModalBody(container, onUpdate) {
  const roster = getRosterInPhotoOrder();
  const hasPhoto = Boolean(activePhotoUrl);

  container.innerHTML = `
    <div class="calib-intro">
      <p>
        Orden oficial de izquierda a derecha en la foto grupal:
        <strong>${roster.map((m) => m.nickname).join(', ')}</strong>.
      </p>
      <div class="calib-actions">
        <label class="btn btn--primary" for="squad-photo-input">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <span>${hasPhoto ? 'Cambiar foto grupal' : 'Subir foto grupal'}</span>
        </label>
        <input id="squad-photo-input" type="file" accept="image/*" class="sr-only" />
        <button type="button" class="btn btn--ghost" data-action="reset-crops">Restablecer recortes</button>
        <button type="button" class="btn btn--ghost" data-action="copy-crops">Copiar JSON</button>
        ${hasPhoto ? '<button type="button" class="btn btn--ghost btn--danger" data-action="clear-photo">Quitar foto</button>' : ''}
      </div>
      <p class="calib-hint" id="calib-status" role="status"></p>
    </div>

    <div class="calib-grid">
      ${roster
        .map((member) => {
          const crop = getCropForGamertag(member.gamertag);
          return `
            <fieldset class="calib-card" data-gamertag="${escapeAttr(member.gamertag)}">
              <legend>${member.photoIndex + 1}. ${escapeAttr(member.nickname)}</legend>
              <div class="calib-preview">
                ${renderAvatarHtml(member.gamertag, { size: 'lg', tier: 'Gold' })}
                <span class="calib-gamertag">${escapeAttr(member.gamertag)}</span>
              </div>
              <label class="calib-slider">
                <span>Posición X <output>${crop.x}%</output></span>
                <input type="range" min="0" max="100" step="1" value="${crop.x}" data-crop-field="x" />
              </label>
              <label class="calib-slider">
                <span>Posición Y <output>${crop.y}%</output></span>
                <input type="range" min="0" max="100" step="1" value="${crop.y}" data-crop-field="y" />
              </label>
              <label class="calib-slider">
                <span>Zoom <output>${crop.zoom.toFixed(1)}x</output></span>
                <input type="range" min="1" max="6" step="0.1" value="${crop.zoom}" data-crop-field="zoom" />
              </label>
            </fieldset>
          `;
        })
        .join('')}
    </div>
  `;

  const statusEl = container.querySelector('#calib-status');
  const fileInput = container.querySelector('#squad-photo-input');

  fileInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      statusEl.textContent = 'Selecciona un archivo de imagen válido (JPG, PNG o WebP).';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setCustomPhotoDataUrl(String(reader.result));
      renderCalibrationModalBody(container, onUpdate);
      onUpdate();
    };
    reader.readAsDataURL(file);
  });

  container.querySelectorAll('.calib-card').forEach((card) => {
    const gamertag = card.dataset.gamertag;
    const previewContainer = card.querySelector('.calib-preview');

    card.querySelectorAll('input[data-crop-field]').forEach((input) => {
      input.addEventListener('input', () => {
        const current = getCropForGamertag(gamertag);
        const field = input.dataset.cropField;
        const val = Number(input.value);
        current[field] = val;
        setCropForGamertag(gamertag, current);

        const output = input.closest('.calib-slider')?.querySelector('output');
        if (output) {
          output.textContent = field === 'zoom' ? `${val.toFixed(1)}x` : `${Math.round(val)}%`;
        }

        // Actualizar preview en vivo
        const oldAvatar = previewContainer.querySelector('.avatar');
        if (oldAvatar && activePhotoUrl) {
          oldAvatar.style.backgroundSize = `${Math.round(current.zoom * 100)}% auto`;
          oldAvatar.style.backgroundPosition = `${current.x}% ${current.y}%`;
        }

        onUpdate();
      });
    });
  });

  container.querySelector('[data-action="reset-crops"]')?.addEventListener('click', () => {
    resetAvatarCalibration();
    renderCalibrationModalBody(container, onUpdate);
    onUpdate();
  });

  container.querySelector('[data-action="clear-photo"]')?.addEventListener('click', () => {
    setCustomPhotoDataUrl(null);
    renderCalibrationModalBody(container, onUpdate);
    onUpdate();
  });

  container.querySelector('[data-action="copy-crops"]')?.addEventListener('click', async () => {
    const exported = getRosterInPhotoOrder().map((m) => ({
      nickname: m.nickname,
      gamertag: m.gamertag,
      photoIndex: m.photoIndex,
      defaultCrop: getCropForGamertag(m.gamertag),
    }));
    const jsonText = JSON.stringify(exported, null, 2);
    try {
      await navigator.clipboard.writeText(jsonText);
      statusEl.textContent = 'Configuración de recortes copiada al portapapeles.';
    } catch {
      statusEl.textContent = 'No se pudo copiar automáticamente; abre la consola para ver el JSON.';
      console.info('MANCOSQUAD Avatar Crops:', jsonText);
    }
  });
}
