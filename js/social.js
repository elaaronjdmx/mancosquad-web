import { ROSTER, CLAN_CONFIG } from './config.js';
import { renderAvatarHtml } from './avatars.js';
import { playTap } from './sound.js';

const endpoint = 'https://script.google.com/macros/s/AKfycbymqH-782_SjqvJXcALgqgKXc25PwUBkfKneHe_p-3TVxJnbHnAc6_CCP5taDD-z02XDg/exec';
const reactions = ['🖕 ¡Pinche manco!', '🌳 Campero de mierda', '🐀 Pinche rata', '📦 Lootero compulsivo',
  '🐔 Cárgame, precioso', '👑 Respeto, cabrón', '🍺 Caguapuyi', '❤️ Te extraño, cabrón',
  '💻 El más hacker', '📡 El más Autista'];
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

export function initSocial(refreshStats) {
  const dialog = document.querySelector('#central');
  const body = dialog.querySelector('#central-body');
  const status = dialog.querySelector('[role=status]');
  const open = document.querySelector('#social-open');
  const squad = document.querySelector('#hero-squad-showcase');
  let user, data, target, busy = false, last = 0;
  const awards = ['Manco del pueblo','Guardabosques certificado',null,'Empleado de Mercado Libre',
    null,'El patrón',null,'El más querido','El más hacker','El más Autista','El más cagapalos'];
  const date = new Intl.DateTimeFormat('es-MX',{dateStyle:'short',timeStyle:'short',timeZone:'America/Mexico_City'});
  function weekly(person, compact=false) {
    const counts = person.received.map((count,i) => ({count,label:reactions[i]}))
      .filter(item => item.count).sort((a,b) => b.count-a.count);
    return counts.slice(0,compact ? 3 : 8).map(item =>
      (compact ? item.label.split(' ')[0] : item.label) + ' ' + item.count).join(' · ');
  }
  function activity() {
    if (!data.wall) return '';
    const prizes = awards.map((title,i) => {
      if (!title) return '';
      const score = p => i === reactions.length ? p.sent : p.received[i];
      const max = Math.max(...data.people.map(score));
      if (!max) return '';
      const winners = data.people.filter(p => score(p) === max).map(p => nameOf(p.id));
      return '<p>'+title+' · <b>'+winners.join(', ')+' ('+max+')</b></p>';
    }).join('');
    const log = data.people[0].times ? `<details><summary>Registro del líder · 7 días</summary>
      <small>Hora de Ciudad de México · Promedio entre entradas</small>
      ${data.people.map(p => {
        const times = p.times;
        const gap = Math.round((times.at(-1)-times[0])/(times.length-1));
        const average = times.length > 1 ? ' · cada '+Math.floor(gap/60)+' h '+gap%60+' min' : '';
        return `<details><summary>${nameOf(p.id)} · ${times.length} visitas${average}</summary>
          <small>${times.slice().reverse().map(t=>date.format(t*60000)).join('<br>') || 'Sin visitas'}</small></details>`;
      }).join('')}</details>` : '';
    return `${log}<h3>📢 Muro del clan</h3>
      <div class="social-inbox">${data.wall.map(x=>`<p><b>${nameOf(x.from)} → ${nameOf(x.to)}</b>
        <small>${reactions[x.kind]} · ${elapsed(x.at)}</small></p>`).join('') || 'Todavía no hay reacciones compartidas.'}</div>
      <h3>🏆 Premios de esta semana</h3><small>Desde el lunes · Hora de Ciudad de México</small>
      ${prizes || 'Todavía sin ganadores.'}`;
  }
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
      const person = data?.people.find(p => p.id === id);
      const summary = person?.received ? weekly(person,true) : '';
      let badge = btn.parentElement.querySelector('small');
      if (!badge) {
        badge = document.createElement('small');
        btn.after(badge);
      }
      badge.textContent = summary;
      badge.hidden = !summary;
      btn.textContent = id === user?.id ? '🔔 Yo' : '⚡ Dar';
      btn.setAttribute('aria-label', id === user?.id ? 'Mis avisos' : 'Reaccionar a ' + nameOf(id));
    }
    const count = data?.inbox.filter(x => x.at > data.read).length || 0;
    const profile = document.querySelector('#dossier-content .dossier-identity');
    if (profile) {
      profile.querySelector('.recognition')?.remove();
      const member = data?.people.find(p => p.id.toLowerCase() === location.hash.split('/')[1]?.toLowerCase());
      if (member?.received) {
        const panel = document.createElement('p');
        panel.className = 'recognition';
        panel.textContent = 'Reconocimientos de la semana · '+(weekly(member) || 'Aún sin reacciones');
        profile.append(panel);
      }
    }
    open.textContent = user ? '🔔 ' + nameOf(user.id) + ' · ' + (count ? count + ' sin leer' : 'Central del clan') : '🔔 Central del clan · Entrar';
  }
  new MutationObserver(decorate).observe(squad, {childList:true});
  new MutationObserver(decorate).observe(document.querySelector('#dossier-content'), {childList:true});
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
        <small>El clan verá tu última actividad y el total de visitas de 7 días. Aarón verá las horas de entrada. La sesión dura hasta 30 días. Puedes consultar estadísticas como visitante.</small>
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
        <small>Todos los integrantes con sesión verán tu nombre y la reacción en el muro.</small>
        <div class="social-grid">${reactions.map((r,i) => button('send'+i,r)).join('')}</div>
        ${button('home','← Mis avisos')}`;
      return;
    }
    body.innerHTML = `<div class="social-person">${renderAvatarHtml(user.id,{size:'sm'})}<strong>${nameOf(user.id)}</strong>${button('logout','Salir')}</div>
      ${button('pubg','🔄 Actualizar desde PUBG')}
      <small>Ranked Squad TPP · Una consulta cada 5 min para todo el clan.</small>
      <h3>Mis avisos</h3>${data.inbox.some(x=>x.at>data.read) ? button('read','Marcar como leídos') : ''}
      <div class="social-inbox">${data.inbox.map(x=>`<button data-do="${x.from}" class="${x.at>data.read?'new':''}"><b>${nameOf(x.from)}</b> · ${reactions[x.kind]} <small>${elapsed(x.at)} · Responder ↩</small></button>`).join('') || '<small>Nadie te ha mentado la madre. Todavía.</small>'}</div>
      ${activity()}
      <h3>Inteligencia del clan</h3><small>Última actividad · Visitas en 7 días</small>
      ${data.people.map(p=>`<button class="social-row" data-do="${p.id}" ${p.id===user.id?'disabled':''}>${renderAvatarHtml(p.id,{size:'sm'})}<b>${nameOf(p.id)}</b><span>${elapsed(p.seen)}</span><strong>${p.visits}</strong></button>`).join('')}
      <small>Ahora = actividad en los últimos 2 min. Una nueva visita tras 30 min de ausencia. Toca a un compa para reaccionar.</small>`;
  }
  async function updatePubg() {
    busy = true;
    body.inert = true;
    status.textContent = 'Consultando las clasificatorias de PUBG…';
    try {
      const response = await fetch(CLAN_CONFIG.appsScriptUrl, {
        method:'POST', credentials:'omit', referrerPolicy:'no-referrer',
        body:JSON.stringify({...user,action:'refresh'}), signal:AbortSignal.timeout(90000)
      });
      const result = await response.json();
      if (result.error === 'auth') {
        status.textContent = 'Vuelve a entrar a la Central para actualizar.';
      } else if (result.ok || result.error === 'wait' || result.error === 'busy') {
        const loaded = await refreshStats();
        const time = document.querySelector('#hero-updated').textContent;
        const message = result.ok ? '✓ PUBG actualizado' : result.error === 'busy'
          ? 'Ya hay una consulta en curso. Revisa en un momento.'
          : 'Espera ' + result.seconds + ' s para otra consulta.';
        status.textContent = message + (loaded ? ' · Resumen ' + time : ' · Vuelve a cargar la página.');
      } else {
        status.textContent = 'PUBG no respondió. Intenta de nuevo en 5 min.';
      }
    } catch {
      status.textContent = 'No se pudo confirmar la consulta. Revisa el resumen con 🔄 en Inicio.';
    } finally {
      busy = false;
      body.inert = false;
    }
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
      if (dialog.open && !(action === 'sync' && body.querySelector('.social-grid, details[open]'))) draw();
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
  document.addEventListener('ms:react', (e) => {
    if (e.detail) show(String(e.detail));
  });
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
    if (a === 'pubg') updatePubg();
    else if (a.startsWith('send')) request('react',{target,kind:Number(a.slice(4)),share:true});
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
