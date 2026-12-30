const audio = document.getElementById('music-track');
const play = document.getElementById('music-play');
const details = document.getElementById('music-details');
const panel = document.getElementById('music-panel');
const position = document.getElementById('music-position');
const volume = document.getElementById('music-volume');
const status = document.getElementById('music-status');
const elapsed = document.getElementById('music-elapsed');
const length = document.getElementById('music-length');
const level = document.getElementById('music-level');
const player = play.closest('.music-player');

function preference(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch {
    // El reproductor también funciona sin almacenamiento local.
  }
}

function formatTime(seconds) {
  const total = Math.floor(seconds);
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

function setPanel(visible) {
  panel.hidden = !visible;
  details.setAttribute('aria-expanded', String(visible));
}

details.onclick = () => setPanel(panel.hidden);
document.getElementById('music-close').onclick = () => {
  setPanel(false);
  details.focus();
};
document.addEventListener('pointerdown', event => {
  if (!player.contains(event.target)) setPanel(false);
});
player.addEventListener('focusout', event => {
  if (event.relatedTarget && !player.contains(event.relatedTarget)) setPanel(false);
});
player.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !panel.hidden) {
    setPanel(false);
    details.focus();
  }
});

volume.value = preference('ms.music.volume') ?? volume.value;
function applyVolume() {
  audio.volume = Number(volume.value) / 100;
  level.textContent = volume.value + '%';
}
applyVolume();
if (Math.abs(audio.volume - Number(volume.value) / 100) > 0.01) {
  volume.closest('label').textContent = 'Usa los botones de volumen del dispositivo.';
}
volume.oninput = () => {
  applyVolume();
  preference('ms.music.volume', volume.value);
};

audio.onloadedmetadata = () => {
  if (!Number.isFinite(audio.duration)) return;
  position.max = audio.duration;
  position.disabled = false;
  length.textContent = formatTime(audio.duration);
};
audio.ontimeupdate = () => {
  position.value = audio.currentTime;
  elapsed.textContent = formatTime(audio.currentTime);
  position.setAttribute('aria-valuetext', elapsed.textContent + ' de ' + length.textContent);
};
position.oninput = () => { audio.currentTime = Number(position.value); };

function renderPlayback() {
  const playing = !audio.paused;
  player.classList.toggle('is-playing', playing);
  play.textContent = playing ? 'Ⅱ' : '▶';
  play.title = (playing ? 'Pausar' : 'Reproducir') + ' Niño del Kar';
  play.setAttribute('aria-label', play.title);
}
audio.onplay = renderPlayback;
audio.onpause = renderPlayback;
audio.onplaying = () => { status.textContent = ''; };

async function start() {
  try {
    await audio.play();
  } catch (error) {
    if (error.name === 'AbortError') return;
    renderPlayback();
    status.textContent = error.name === 'NotAllowedError'
      ? 'Toca ▶ para iniciar la música.'
      : 'No se pudo reproducir. Intenta de nuevo.';
  }
}

play.onclick = () => {
  if (!audio.paused) {
    audio.pause();
    preference('ms.music.play', '0');
  } else {
    preference('ms.music.play', '1');
    start();
  }
};

// Si el navegador bloquea la reproducción automática, el botón sigue disponible.
if (preference('ms.music.play') !== '0') start();
