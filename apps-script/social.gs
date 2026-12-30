// Proyecto independiente. No se instala junto al script de estadísticas.
// Sustituir el objeto vacío por los verificadores SHA-256 de las invitaciones privadas.
const invites = {};
const ids = ['Carlosgtzmx','Nady3','aaronjdmx','MickMars01','BubuSavage24','JosoJaguar96','HECTORPE50'];
const minute = 60000;
const day = 1440 * minute;

function digest(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value)
    .map(n => ('0' + (n & 255).toString(16)).slice(-2)).join('');
}

function doPost(e) {
  const out = data => ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  const lock = LockService.getScriptLock();
  try {
    if (!e.postData || e.postData.contents.length > 600) return out({error:'invalid'});
    const input = JSON.parse(e.postData.contents);
    if (!input || !ids.includes(input.id)) return out({error:'invalid'});
    if (!lock.tryLock(4000)) return out({error:'busy'});
    return out(social(input, PropertiesService.getScriptProperties(), Date.now()));
  } catch (_) {
    return out({error:'busy'});
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function social(req, store, now) {
  const {id, action, pin, code, token, target, kind} = req;
  const data = store.getProperties();
  const load = name => data[name] ? JSON.parse(data[name]) :
    {visits:[], seen:0, inbox:[], sessions:[], sent:[], read:0};
  const me = load(id);
  const today = Math.floor((now - 6 * 60 * minute) / day);
  const monday = today - (today + 3) % 7;
  const save = () => store.setProperty(id, JSON.stringify(me));
  let session;
  if (action === 'login') {
    if (!invites[id] || typeof pin !== 'string' || !/^\d{4}$/.test(pin)) return {error:'auth'};
    if (me.until > now) return {error:'locked'};
    if (!me.secret) {
      if (typeof code !== 'string' || digest(code) !== invites[id]) return {error:'invite'};
      me.secret = Utilities.getUuid() + Utilities.getUuid();
      me.pin = digest(me.secret + pin);
    }
    if (digest(me.secret + pin) !== me.pin) {
      me.fails = (me.fails || 0) + 1;
      if (me.fails >= 5) {
        me.until = now + 15 * minute;
        me.fails = 0;
      }
      save();
      return {error: me.until > now ? 'locked' : 'auth'};
    }
    me.fails = 0;
    session = Utilities.getUuid() + Utilities.getUuid();
    me.sessions = me.sessions.filter(s => s.end > now).slice(-3);
    me.sessions.push({key:digest(session),end:now + 30 * day});
  } else {
    if (typeof token !== 'string' || !me.sessions.some(s => s.end > now && s.key === digest(token))) return {error:'expired'};
    if (action === 'logout') {
      me.sessions = me.sessions.filter(s => s.key !== digest(token));
      save();
      return {ok:true};
    }
    if (action === 'react') {
      if (!ids.includes(target) || target === id || !Number.isInteger(kind) || kind < 0 || kind > 9) return {error:'invalid'};
      me.sent = me.sent.filter(r => now - r.at < 60 * minute);
      if (me.sent.length >= 20 || me.sent.some(r => now-r.at < 5000 || (r.target === target && now-r.at < minute))) return {error:'limit'};
      me.sent.push({target,at:now});
      const other = load(target);
      const shared = req.share === true;
      other.inbox = [{from:id,at:now,kind,shared},...other.inbox].slice(0,30);
      if (shared) {
        // Dos dígitos por envío (destinatario y reacción). Mantiene el total
        // semanal aunque la bandeja del destinatario supere los 30 avisos.
        if (me.week !== monday) me.tally = '';
        me.week = monday;
        me.tally += String(ids.indexOf(target)) + kind;
      }
      data[target] = JSON.stringify(other);
    } else if (action === 'read') {
      me.read = Math.max(me.read, Math.min(now, Number(req.through) || 0));
    } else if (action !== 'sync') return {error:'invalid'};
  }
  // Una visita por periodo de actividad. Actualizar la pestaña no suma visitas.
  me.visits = me.visits.filter(t => now-t*minute < 7*day);
  if (now-me.seen >= 30*minute) me.visits.push(Math.floor(now/minute));
  me.seen = now;
  if (action === 'react') store.setProperties({[target]:data[target], [id]:JSON.stringify(me)});
  else save();
  const wall = [];
  const people = ids.map(name => {
    const p = name === id ? me : load(name);
    const times = p.visits.filter(t => now-t*minute < 7*day);
    const tally = p.week === monday ? p.tally : '';
    for (const item of p.inbox) {
      if (item.shared && now - item.at < 7*day) wall.push({...item,to:name});
    }
    return {id:name,seen:p.seen,visits:times.length,
      times:id === 'aaronjdmx' ? times : undefined,
      sent:tally.length/2, received:Array(10).fill(0)};
  });
  for (const person of people) {
    const p = person.id === id ? me : load(person.id);
    if (p.week !== monday) continue;
    for (let i=0; i<p.tally.length; i+=2) {
      people[p.tally[i]].received[p.tally[i+1]]++;
    }
  }
  wall.sort((a,b) => b.at-a.at);
  return {id,session,now,read:me.read,inbox:me.inbox,people,wall:wall.slice(0,30)};
}
