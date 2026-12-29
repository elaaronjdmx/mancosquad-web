import { ROSTER } from './config.js';
import { renderAvatarHtml } from './avatars.js';
import { playTap } from './sound.js';

const endpoint = 'https://script.google.com/macros/s/AKfycbymqH-782_SjqvJXcALgqgKXc25PwUBkfKneHe_p-3TVxJnbHnAc6_CCP5taDD-z02XDg/exec';
const reactions = ['🖕 ¡Pinche manco!', '🌳 Campero de mierda', '🐀 Pinche rata', '📦 Lootero compulsivo',
  '🐔 Cárgame, papito', '👑 Respeto, cabrón', '🍺 ¿Hoy se juega o qué?', '❤️ Te extraño, cabrón'];
const key = 'ms.social.v1';
const nameOf = id => ROSTER.find(m => m.gamertag === id)?.nickname || 'Clan';
const button = (action, label) => `<button type="button" data-do="${action}" class="btn btn--secondary btn--sm">${label}</button>`;
const errors = {
  auth: 'Revisa tu jugador y PIN.',
  invite: 'Para activar tu jugador, pide a Aarón tu código privado y elige un PIN.',
  locked: 'Demasiados intentos. Espera 15 minutos.',
  expired: 'Vuelve a iniciar sesión.',
  limit: 'Bájale, cabrón 😅 Una por minuto a cada compa, 5 s entre envíos y 20 por hora.',
  busy: 'Central sin conexión. Intenta de nuevo en un momento.'
};

export function initSocial() {
  const dialog = document.querySelector('#central');
  const body = dialog.querySelector('#central-body');
  const status = dialog.querySelector('[role=status]');
  const open = document.querySelector('#social-open');
  const squad = document.querySelector('#hero-squad-showcase');
  let user, data, target, busy = false, last = 0;
  try { user = JSON.parse(localStorage.getItem(key)); } catch {}
  function store(value) {
    user = value;
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
    } catch {}
  }
  function decorate() {
    squad.querySelectorAll(':scope > button[data-open-profile]').forEach(chip => {
      const box = document.createElement('div');
      const id = chip.dataset.openProfile;
      box.className = 'social-chip';
      chip.replaceWith(box);
      box.append(chip);
      box.insertAdjacentHTML('beforeend', button(id, 'Reaccionar'));
      box.lastChild.setAttribute('aria-label', 'Reaccionar a ' + nameOf(id));
      box.lastChild.onclick = () => show(id);
    });
    for (const btn of squad.querySelectorAll('[data-do]')) {
      const id = btn.dataset.do;
      btn.textContent = id === user?.id ? '🔔 Yo' : '⚡ Dar';
      btn.setAttribute('aria-label', id === user?.id ? 'Mis avisos' : 'Reaccionar a ' + nameOf(id));
    }
    const count = data?.inbox.filter(x => x.at > data.read).length || 0;
    open.textContent = user ? '🔔 ' + nameOf(user.id) + ' · ' + (count ? count + ' sin leer' : 'Central del clan') : '🔔 Central del clan · Entrar';
  }
  new MutationObserver(decorate).observe(squad, {childList:true});
  decorate();

  function elapsed(at) {
    if (!at) return 'Sin visitas';
    const min = Math.floor((data.now-at)/60000);
    return min < 2 ? 'Ahora' : min < 60 ? min+' min' : min < 1440 ? Math.floor(min/60)+' h' : Math.floor(min/1440)+' d';
  }
  function draw() {
    if (!user) {
      body.innerHTML = `<form id="clan-login">
        <label>¿Qué manco eres?<select name="id" required><option value="">Elige tu jugador</option>${ROSTER.map(m => '<option value="'+m.gamertag+'">'+m.nickname+'</option>').join('')}</select></label>
        <label>PIN personal · 4 dígitos<input required name="pin" inputmode="numeric" type="password" pattern="[0-9]{4}" maxlength="4" autocomplete="off"></label>
        <label>Código privado · solo la primera vez<input name="code" autocomplete="off" type="password" maxlength="64" placeholder="Pídeselo a Aarón"></label>
        <small>La primera vez, elige un PIN nuevo. Al entrar, el clan verá tu última actividad y visitas de 7 días. Se recuerda la sesión hasta 30 días en este navegador. Puedes seguir viendo estadísticas sin entrar.</small>
        <button class="btn btn--primary">Entrar${target ? ' para reaccionar a '+nameOf(target) : ' al clan'}</button></form>`;
      return;
    }
    if (target === user.id) target = null;
    if (!data) {
      body.innerHTML = button('sync','Reconectar') + button('logout','Salir');
      return;
    }
    if (target) {
      body.innerHTML = `<div class="social-person">${renderAvatarHtml(target,{size:'md'})}<strong>${nameOf(user.id)} → ${nameOf(target)}</strong></div>
        <small>Tu compa verá tu nombre. Toca una reacción para enviarla.</small>
        <div class="social-grid">${reactions.map((r,i) => button('send'+i,r)).join('')}</div>
        ${button('home','← Mis avisos')}`;
      return;
    }
    body.innerHTML = `<div class="social-person">${renderAvatarHtml(user.id,{size:'sm'})}<strong>${nameOf(user.id)}</strong>${button('logout','Salir')}</div>
      <h3>Mis avisos</h3>${data.inbox.some(x=>x.at>data.read) ? button('read','Marcar como leídos') : ''}
      <div class="social-inbox">${data.inbox.map(x=>`<button data-do="${x.from}" class="${x.at>data.read?'new':''}"><b>${nameOf(x.from)}</b> · ${reactions[x.kind]} <small>${elapsed(x.at)} · Responder ↩</small></button>`).join('') || '<small>Nadie te ha mentado la madre. Todavía.</small>'}</div>
      <h3>Inteligencia del clan</h3><small>Última actividad · Visitas en 7 días</small>
      ${data.people.map(p=>`<button class="social-row" data-do="${p.id}" ${p.id===user.id?'disabled':''}>${renderAvatarHtml(p.id,{size:'sm'})}<b>${nameOf(p.id)}</b><span>${elapsed(p.seen)}</span><strong>${p.visits}</strong></button>`).join('')}
      <small>Ahora = actividad en los últimos 2 min. Una nueva visita tras 30 min de ausencia. Toca a un compa para reaccionar.</small>`;
  }
  async function request(action, fields={}) {
    if (busy) return;
    busy = true;
    const to = fields.target;
    status.textContent = action === 'sync' ? '' : 'Conectando…';
    if (action !== 'sync') body.inert = true;
    try {
      const response = await fetch(endpoint, {method:'POST', credentials:'omit', referrerPolicy:'no-referrer',
        body:JSON.stringify({...user,action,...fields}), signal:AbortSignal.timeout(18000)});
      const result = await response.json();
      if (result.error) {
        if (result.error === 'expired') { store(null); data=null; draw(); }
        status.textContent = errors[result.error] || errors.busy;
        return;
      }
      if (action === 'logout') {
        store(null); data=null; target=null; draw(); dialog.close(); return;
      }
      if (result.session) store({id:result.id,token:result.session});
      data = result;
      last = Date.now();
      if (dialog.open && !(target && action === 'sync' && body.querySelector('.social-grid'))) draw();
      if (action === 'react') {
        playTap();
        status.textContent = '✓ Enviado a '+nameOf(to)+' · '+reactions[fields.kind];
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) status.animate([{transform:'translateY(6px)',opacity:.3},{transform:'none',opacity:1}],300);
      } else status.textContent='';
    } catch {
      status.textContent = errors.busy;
      if (action === 'logout') { store(null); data=null; target=null; draw(); status.textContent='Sesión quitada de este navegador sin confirmar en el servidor.'; }
    } finally {
      busy=false; body.inert=false; decorate();
    }
  }
  function show(id=null) {
    target=id;
    status.textContent='';
    draw();
    dialog.showModal();
    if (user && (!data || Date.now()-last > 30000)) request('sync');
  }
  open.onclick = () => show();
  body.onsubmit = e => {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.target));
    fields.code = fields.code.trim();
    request('login',fields);
  };
  body.onclick = e => {
    const a = e.target.closest('[data-do]')?.dataset.do;
    if (!a) return;
    if (busy) { status.textContent = 'Actualizando… vuelve a tocar en un momento.'; return; }
    status.textContent='';
    if (a.startsWith('send')) request('react',{target,kind:Number(a.slice(4))});
    else if (a === 'read') request('read',{through:data.inbox[0].at});
    else if (a === 'logout' || a === 'sync') request(a);
    else { target = a === 'home' ? null : a; draw(); }
  };
  dialog.onclose = () => {body.replaceChildren(); status.textContent='';};
  const refresh = () => {
    if (!document.hidden && user && Date.now()-last >= 55000) request('sync');
  };
  document.addEventListener('visibilitychange',refresh);
  setInterval(refresh,60000);
  refresh();
}
