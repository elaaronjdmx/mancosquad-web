import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {ROSTER} from '../js/config.js';

const source = fs.readFileSync(new URL('../apps-script/social.gs',import.meta.url),'utf8');
const [a,b] = ROSTER.map(m=>m.gamertag);
function setup(){
  const ctx = vm.createContext({Utilities:{
    getUuid:randomUUID,DigestAlgorithm:{SHA_256:'sha256'},
    computeDigest:(algo,value)=>Array.from(createHash(algo).update(value).digest())
  }});
  vm.runInContext(source + '\nids.forEach(id=>invites[id]=digest("test-"+id));',ctx);
  const db = {};
  const store = {getProperties:()=>({...db}),setProperty:(k,v)=>db[k]=v,setProperties:obj=>Object.assign(db,obj)};
  let time = Date.now();
  const call = (id,action,args={})=>ctx.social({id,action,...args},store,time);
  const login = id => call(id,'login',{pin:'0420',code:'test-'+id}).session;
  return {db,call,login,advance:min=>time+=min*60000};
}
test('Alta por invitación, bloqueo, cierre y caducidad',()=>{
  const {call,login,advance}=setup();
  assert.equal(call(a,'login',{pin:'0420'}).error,'invite');
  assert.equal(call(a,'sync').error,'expired');
  const token=login(a);
  assert.equal(call(b,'sync',{token}).error,'expired');
  assert.ok(call(a,'logout',{token}).ok);
  assert.equal(call(a,'sync',{token}).error,'expired');
  for(let i=0;i<5;i++) call(a,'login',{pin:'0000'});
  assert.equal(call(a,'login',{pin:'0420'}).error,'locked');
  advance(16);
  const next=call(a,'login',{pin:'0420'}).session;
  assert.ok(next);
  advance(31*1440);
  assert.equal(call(a,'sync',{token:next}).error,'expired');
});
test('Avisos privados, destinatario, límites, lectura y siete días móviles',()=>{
  const {call,login,advance}=setup();
  const token=login(a), tb=login(b);
  const send=(target,kind)=>call(a,'react',{token,target,kind});
  assert.equal(send(a,0).error,'invalid');
  assert.equal(send(b,10).error,'invalid');
  assert.equal(send(b,0).inbox.length,0);
  assert.equal(send(b,1).error,'limit');
  const received=call(b,'sync',{token:tb});
  assert.equal(received.inbox[0].from,a);
  assert.equal(received.people[0].visits,1);
  assert.equal(received.people.length,7);
  const through=received.inbox[0].at;
  assert.equal(call(b,'read',{token:tb,through}).read,through);
  advance(31);
  assert.equal(send(b,7).people[0].visits,2);
  advance(8*1440);
  assert.equal(call(a,'sync',{token}).people[0].visits,1);
  assert.equal(call(a,'sync',{token}).people[1].visits,0);
});
test('Solo se comparten envíos nuevos y solo el líder recibe horarios',()=>{
  const {call,login,advance}=setup();
  const token=login(a);
  const leader='aaronjdmx';
  const admin=login(leader);
  call(a,'react',{token,target:b,kind:0});
  advance(31);
  const sent=call(a,'react',{token,target:b,kind:7,share:true});
  assert.equal(sent.people[0].times,undefined);
  assert.equal(sent.people[1].received[0],0);
  assert.equal(sent.people[1].received[7],1);
  const view=call(leader,'sync',{token:admin});
  assert.equal(view.wall.length,1);
  assert.equal(view.wall[0].to,b);
  assert.equal(view.people[0].times.length,2);
  advance(7*1440);
  assert.equal(call(a,'sync',{token}).wall.length,0);
  assert.equal(call(a,'sync',{token}).people[1].received[7],0);
});
test('Los nuevos premios conservan el conteo de las reacciones anteriores',()=>{
  const {call,login,advance}=setup();
  const token=login(a);
  const recipient=login(b);
  for (const kind of [7,8,9]) {
    call(a,'react',{token,target:b,kind,share:true});
    advance(1);
  }
  const view=call(b,'sync',{token:recipient});
  assert.deepEqual(Array.from(view.people[1].received.slice(7)),[1,1,1]);
  assert.equal(view.people[0].sent,3);
  assert.equal(view.wall[0].kind,9);
});
test('La Central no abre hojas ni usa servicios externos',()=>{
  assert.doesNotMatch(source,/SpreadsheetApp|UrlFetchApp|DriveApp|ScriptApp/);
});
