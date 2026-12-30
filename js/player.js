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
const main = document.getElementById('music-main');
const shuffle = document.getElementById('music-shuffle');
const tracks = [
  { file: 'nino-del-kar', title: 'Niño del Kar', duration: '2:01' },
  { file: 'compa-joso', title: 'Compa Joso', duration: '2:22' },
  { file: 'bubu-en-la-finikera', title: 'Bubu en la Finikera', duration: '2:23' },
  { file: 'manca-navidad', title: 'Manca Navidad', duration: '3:08' },
  { file: 'pelavakas-se-fue-del-squad', title: 'Pelavakas se fue del squad', duration: '2:20' },
  { file: 'compa-nady3-en-el-bar', title: 'Compa Nady3 en el Bar', duration: '3:24' },
  { file: 'fornaite', title: 'Fornaite', duration: '1:51' }
];
let current = 0;
let random = preference('ms.music.shuffle') === '1';
let remaining = [];
const history = [];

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
  for (const control of [play, main]) {
    control.textContent = playing ? 'Ⅱ' : '▶';
    control.title = (playing ? 'Pausar' : 'Reproducir') + ' ' + tracks[current].title;
    control.setAttribute('aria-label', control.title);
  }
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

play.onclick = main.onclick = () => {
  if (!audio.paused) {
    audio.pause();
    preference('ms.music.play', '0');
  } else {
    preference('ms.music.play', '1');
    start();
  }
};

const list = document.getElementById('music-list');
const buttons = tracks.map((track, index) => {
  const item = document.createElement('li');
  const choice = document.createElement('button');
  choice.type = 'button';
  choice.innerHTML = '<span>' + track.title + '</span><small>' + track.duration + '</small>';
  choice.onclick = () => selectTrack(index);
  item.append(choice);
  list.append(item);
  return choice;
});

function selectTrack(index, autoplay = true, remember = true) {
  if (remember && current !== index) {
    history.push(current);
    if (history.length > 50) history.shift();
  }
  current = index;
  remaining = remaining.filter(i => i !== index);
  const track = tracks[current];
  preference('ms.music.track', track.file);
  document.querySelector('.music-title').textContent = track.title;
  document.getElementById('music-name').textContent = track.title;
  details.setAttribute('aria-label', 'Controles de ' + track.title);
  buttons.forEach((button, i) => button.setAttribute('aria-current', String(i === index)));
  position.disabled = true;
  position.value = 0;
  elapsed.textContent = '0:00';
  length.textContent = track.duration;
  status.textContent = '';
  audio.src = 'assets/music/' + track.file + '.mp3';
  renderPlayback();
  if (autoplay) {
    preference('ms.music.play', '1');
    start();
  }
}

function nextTrack() {
  if (!random) return selectTrack((current + 1) % tracks.length);
  if (!remaining.length) remaining = tracks.map((_, i) => i).filter(i => i !== current);
  selectTrack(remaining[Math.floor(Math.random() * remaining.length)]);
}
audio.onended = nextTrack;
document.getElementById('music-next').onclick = nextTrack;
document.getElementById('music-prev').onclick = () => {
  selectTrack(history.pop() ?? (current + tracks.length - 1) % tracks.length, true, false);
};
shuffle.setAttribute('aria-pressed', String(random));
shuffle.onclick = () => {
  random = !random;
  remaining = [];
  shuffle.setAttribute('aria-pressed', String(random));
  preference('ms.music.shuffle', random ? '1' : '0');
};

const saved = tracks.findIndex(track => track.file === preference('ms.music.track'));
selectTrack(Math.max(saved, 0), false);
// Si el navegador bloquea la reproducción automática, el botón sigue disponible.
if (preference('ms.music.play') !== '0') start();
