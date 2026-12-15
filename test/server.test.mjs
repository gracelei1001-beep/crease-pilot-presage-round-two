import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {serve} from '../server.mjs';

async function fixture(t,extra={}){
  const commands=[];
  let worker;
  const opts={envKey:'',lifetime:4000,...extra};
  const server=await serve({...opts,spawnWorker:()=>{
    worker=new EventEmitter();
    worker.connected=true;worker.pid=5;
    worker.send=(m,cb)=>{
      commands.push(m);
      queueMicrotask(()=>cb());
      if(m.type==='stop')setImmediate(()=>{worker.connected=false;worker.emit('exit',0);});
    };
    return worker;
  }});
  t.after(()=>server.close());
  const {origin}=server;
  const send=(path,options)=>fetch(origin+path,options);
  const data={key:'for-test-only',adult:true,free:true,consent:true,id:''};
  const post=(path,payload=data,extraHeaders={})=>send(path,{
    method:'POST',headers:{origin,'Content-Type':'application/json','X-Crease':'1',...extraHeaders},
    body:JSON.stringify(payload)
  });
  return {origin,commands,data,send,post,get worker(){return worker;}};
}
test('preview can render every local file but cannot open the SDK',async t=>{
  const f=await fixture(t,{preview:true,envKey:'never-use'});
  for(const name of ['', 'app.mjs','art.mjs','paper.mjs','studio.mjs','flight.mjs','controls.mjs',
    'app.css','terms.html','mark.svg','grotesk.woff2','plex.woff2']){
    const r=await f.send('/'+name);
    assert.equal(r.status,200,name);
    assert.ok((await r.arrayBuffer()).byteLength>60);
    assert.match(r.headers.get('permissions-policy'),/camera=\(\)/);
  }
  const caps=await (await f.send('/capabilities')).json();
  assert.equal(caps.preview,true);assert.equal(caps.hasKey,false);
  for(const route of ['/devices','/start','/stop','/center'])assert.equal((await f.post(route)).status,403);
  assert.equal(f.worker,undefined);
});
test('private paths, off-origin traffic and incomplete consent are denied',async t=>{
  const f=await fixture(t);
  for(const name of ['.env','lib/roll.mjs','node_modules','server.mjs','app.mjs?anything']){
    assert.ok((await f.send('/'+name)).status>=400);
  }
  for(const h of [{origin:'https://other.invalid'},{origin:'null'},{'X-Crease':''},{'Content-Type':'text/plain'}]){
    assert.equal((await f.post('/start',f.data,h)).status,403);
  }
  for(const k of ['free','consent','adult']){
    for(const bad of [false,'true',1,undefined])assert.equal((await f.post('/start',{...f.data,[k]:bad})).status,403);
  }
  for(const key of ['', '  ', [1],'x'.repeat(2500)])assert.equal((await f.post('/start',{...f.data,key})).status,400);
  assert.equal(f.worker,undefined);
});
test('one active session, limited public fields, recenter, immediate stop',async t=>{
  const f=await fixture(t);
  const stream=await f.post('/start');
  assert.equal(stream.status,200);
  assert.equal(f.commands[0].key,f.data.key);
  assert.equal((await f.post('/start')).status,409);
  assert.equal((await f.post('/center')).status,204);
  f.worker.emit('message',{state:'tracking',angle:7.2,time:6123,value:[1,2,3],key:'no-data'});
  f.worker.emit('message',{state:'video',tag:'must not be sent'});
  assert.equal((await f.post('/stop')).status,204);
  const rows=(await stream.text()).trim().split('\n').map(x=>JSON.parse(x));
  assert.deepEqual(rows,[{state:'starting'},{state:'tracking',angle:7.2,time:6123},{state:'off'}]);
  assert.deepEqual(f.commands.map(c=>c.type),['open','center','stop']);
});
test('session deadline ends the stream without browser cooperation',async t=>{
  const f=await fixture(t,{lifetime:70});
  const res=await f.post('/start');const log=await res.text();
  assert.match(log,/Session limit/);
  assert.equal(f.commands.at(-1).type,'stop');
});
test('closing a tab releases the worker early',async t=>{
  const f=await fixture(t);const res=await f.post('/start');
  const closed=new Promise(resolve=>f.worker.once('exit',resolve));
  await res.body.cancel();await closed;
  assert.equal(f.commands.at(-1).type,'stop');
});
test('an authentication failure closes the worker and allows a fresh session',async t=>{
  const f=await fixture(t,{envKey:'do-not-echo'});
  const r=await f.post('/start',{...f.data,key:''});
  const closed=new Promise(resolve=>f.worker.once('exit',resolve));
  f.worker.emit('message',{state:'error',hint:'Rejected'});
  assert.equal(f.commands[0].key,'do-not-echo');
  assert.doesNotMatch(await r.text(),/do-not-echo/);
  await closed;
  const restart=await f.post('/start');assert.equal(restart.status,200);
  f.worker.emit('exit',1);
  assert.match(await restart.text(),/Camera stopped/);
});
