import {PageTurn,Run,bankInput} from './controls.mjs';
import {drawStage,mini,short} from './art.mjs';
import {copyFor,drawStudio} from './studio.mjs';

const $=id=>document.getElementById(id);
const set=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
const on=(id,fn)=>$(id).addEventListener('click',fn);
const ctx=$('paper').getContext('2d',{alpha:false});
const s={step:0,mode:'fold',progress:0,t:0,paused:false,suspended:false,
  reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,flight:new Run()};
const turn=new PageTurn(), held=new Set();
const dialog=()=>!!document.querySelector('dialog[open]');
const threshold=()=>Number($('sensitivity').value);
let manualPause=false, playTime=0, session=null, caps={preview:true}, noticeTimer, waiting=false;
let signal=null, lastValid=-Infinity, cue='Ready', lastAction=0, manualCue='Start folding';
const announce=(message)=>{
  clearTimeout(noticeTimer);set('notice',message);
  noticeTimer=setTimeout(()=>set('notice',''),8500);
};
const post=(route,data={},options={})=>fetch(route,{
  method:'POST',headers:{'Content-Type':'application/json','X-Crease':'1'},
  body:JSON.stringify(data),cache:'no-store',...options
});
const cards=short.map((name,i)=>{
  const b=document.createElement('button'),span=document.createElement('span');
  const num=document.createElement('span'),label=document.createElement('b');
  b.className='tile';num.className='num';num.textContent='0'+(i+1);
  label.textContent=name;span.append(num,label);
  const c=document.createElement('canvas');c.width=300;c.height=184;c.setAttribute('aria-hidden','true');
  const paint=c.getContext('2d');paint.scale(2,2);mini(paint,i+1);
  b.append(span,c);b.onclick=()=>page(i+1);$('rail').append(b);return b;
});

function pauseState(){
  const fly=s.mode==='fly';
  s.suspended=fly && !!session && (waiting||!signal);
  s.paused=manualPause || dialog() || document.hidden || s.suspended;
  if(fly && !s.flight.done) set('nextText',manualPause?'Resume':'Pause flight');
  set('play',s.progress>=1?'Replay':s.paused?'Play':'Pause');
}
function display(){
  pauseState();
  const fly=s.mode==='fly',finished=s.flight.done;
  const [k,a,b,h,button,tip]=copyFor(s);
  set('kicker',k);set('title1',a);set('title2',b);set('hint',h);
  set('tip',tip);set('stepIcon',fly?'◎':'▱');set('nextText',button);
  set('arr',fly&&!finished?(manualPause?'▶':'Ⅱ'):'→');
  $('back').disabled=!fly && s.step===0;
  $('scrubbox').hidden=fly||!s.step;
  $('steer').hidden=!fly||finished;
  $('scrub').value=s.progress*1000;
  $('fold').setAttribute('aria-pressed',!fly);
  $('fly').setAttribute('aria-pressed',fly);
  $('reduce').setAttribute('aria-pressed',s.reduced);
  set('reduce',s.reduced?'Motion reduced':'Reduce motion');
  $('paper').setAttribute('aria-label',k+'. '+h);
  set('stepCount',fly?'FLIGHT':s.step?'STEP 0'+s.step+' / 06':'6 STEPS');
  cards.forEach((b,i)=>b.setAttribute('aria-current',!fly&&i+1===s.step?'step':'false'));
  if(fly) set('keys',finished?'Choose any fold to go back.':'Hold ← or → to steer. Space pauses.');
  else set('keys','Use ← and → to turn the page.');
}
function manual(action){
  manualCue=action;lastAction=performance.now();
  turn.clear();
}
function page(n,fromGesture=false) {
  held.clear();turn.clear();manualPause=s.reduced;
  s.mode='fold';s.step=Math.min(6,Math.max(0,n));
  s.progress=s.reduced?1:0;playTime=0;
  if(!fromGesture)manual(n?'Fold '+s.step:'Home');
  display();
}
function launch(fromGesture=false){
  held.clear();turn.clear();s.flight.reset();s.mode='fly';manualPause=false;
  if(!fromGesture)manual('Fly');
  display();
}
function toggle(){
  if(s.mode==='fold'){
    if(!s.step)return;
    if(s.progress>=1){s.progress=0;playTime=0;manualPause=false;}
    else manualPause=!manualPause;
  } else if (s.flight.done) return launch();
  else manualPause=!manualPause;
  manual(manualPause?'Pause':'Play');display();
}
function replay(){
  if(s.mode==='fly')return launch();
  if(!s.step)return;
  s.progress=0;playTime=0;manualPause=false;manual('Replay');display();
}
function advance(dir,fromGesture=false){
  if(s.mode==='fly'){
    if(dir<0)page(6,fromGesture);
    else if(s.flight.done)launch(fromGesture);
    else toggle();
  } else if(dir===1&&s.step===6)launch(fromGesture);
  else page(s.step+dir,fromGesture);
}

for(const id of ['setup','shortcuts','capture']){
  $(id).addEventListener('close',()=>{
    held.clear();turn.clear();pauseState();
    if(id==='setup'){
      $('key').value='';
      for(const id of ['over18','accept','free'])$(id).checked=false;
      set('formStatus','');
    }
  });
}
function modal(id){held.clear();turn.clear();$(id).showModal();pauseState();}
function setup(){
  $('online').hidden=caps.preview||!!session;
  $('offHelp').hidden=!caps.preview;
  $('localkey').hidden=!!caps.hasKey;
  set('cancel',session?'Return to activity':'Continue with keyboard');
  check();modal('setup');
}
on('home',()=>page(0));on('fold',()=>page(s.step||1));on('fly',()=>launch());
on('help',()=>modal('shortcuts'));on('back',()=>advance(-1));on('next',()=>advance(1));
on('play',toggle);on('replay',replay);
on('reduce',()=>{
  s.reduced=!s.reduced;
  if(s.mode==='fold' && s.reduced){s.progress=1;manualPause=true;}
  display();
});
$('scrub').oninput=()=>{
  s.progress=Number($('scrub').value)/1000;
  playTime=.32+s.progress*duration();manualPause=true;manual('Inspect crease');pauseState();
};
const keycode={ArrowLeft:-1,ArrowRight:1};
window.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&session){stopCamera();return;}
  if(dialog()||event.altKey||event.ctrlKey||event.metaKey||event.target.nodeName==='INPUT')return;
  const dir=keycode[event.key];
  if(dir){
    event.preventDefault();
    if(event.repeat)return;
    if(s.mode==='fly'&&!s.flight.done){held.add(dir);manual(dir===1?'Right':'Left');}
    else advance(dir);
  } else if(event.code==='Space'&&event.target.nodeName!=='BUTTON'){
    event.preventDefault();if(!event.repeat)toggle();
  } else if(event.code==='KeyR'&&!event.repeat)replay();
});
window.addEventListener('keyup',e=>held.delete(keycode[e.key]));
for(const [id,dir] of [['left',-1],['right',1]]) {
  const b=$(id);
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);held.add(dir);manual(id==='right'?'Right':'Left');};
  b.onpointercancel=b.onlostpointercapture=b.onpointerup=()=>held.delete(dir);
}
window.addEventListener('blur',()=>{held.clear();turn.clear();});
function check(){
  set('value',threshold()+'°');
  $('goLive').disabled=caps.preview||!!session||!$('over18').checked||!$('free').checked||
    !$('accept').checked||!(caps.hasKey||$('key').value.trim());
  turn.clear();
}
$('setup').addEventListener('input',check);
on('connect',()=>session?stopCamera():setup());
on('stop',()=>stopCamera());on('tune',setup);
on('reset',async()=>{
  lost('Look straight ahead');
  try {const r=await post('/center');if(!r.ok)stopCamera();} catch{stopCamera();}
});
on('devices',async()=>{
  $('devices').disabled=true;
  try{
    const r=await post('/devices');if(!r.ok)throw Error();
    const cams=await r.json();
    $('device').replaceChildren(new Option('System default camera',''));
    for(const cam of cams)$('device').append(new Option(cam.name,cam.id));
    set('formStatus',cams.length?'':'No camera listed. Try the keyboard.');
  } catch{set('formStatus','Camera list unavailable. Try the default device.');}
  finally{$('devices').disabled=false;}
});
function status(text){
  set('sensorHint',text);
  set('sensorTitle',signal?'SmartSpectra · Tilt':'SmartSpectra');
  set('angle',signal?signal.angle.toFixed(1)+'°':'—');
  $('needle').style.left=(50+Math.max(-48,Math.min(48,(signal?.angle||0)/threshold()*30)))+'%';
  set('stateLabel',session?(signal?'SmartSpectra tilt':'Waiting for signal'):'Keyboard mode');
  set('cameraLabel',session?'Camera session':'Camera off');
  set('camText',session?'Stop camera':'Hands-free');
  document.body.classList.toggle('live',!!session);$('sensor').hidden=!session;
}
function lost(hint){
  signal=null;waiting=true;turn.clear();cue='Center to resume';
  status(hint);pauseState();
}
let lastGesture='',gestureAt=-Infinity;
function incoming(m){
  if(m.state==='off')return stopCamera(m.hint||'Camera stopped.',false);
  if(m.state!=='tracking'||!Number.isFinite(m.angle)||!Number.isFinite(m.time)){
    lost(m.state==='center'?'Hold steady · '+Math.round(m.progress*100)+'%':m.hint||'Opening the camera…');return;
  }
  const angle=m.angle*($('reverse').checked?-1:1),a=threshold();
  const now=performance.now();
  if(now-lastValid>400){turn.clear();waiting=true;}
  lastValid=now;signal={angle};
  if(Math.abs(angle)<a*.43)waiting=false;
  pauseState();
  if(dialog()){turn.clear();cue='Controls paused';status(cue);return;}
  if(s.mode==='fly'&&!s.flight.done){
    cue=waiting?'Center to resume':manualPause?'Flight paused':Math.abs(angle)<2?'Wings level':angle>0?'Bank right':'Bank left';
  } else {
    const dir=turn.sample(angle,m.time,a);
    if(dir){
      advance(dir,true);gestureAt=now;
      lastGesture=s.mode==='fly'?'Flight started':s.step?'Fold 0'+s.step+' opened':'Back to the start';
    }
    const side=turn.side>0?'right':'left';
    cue=turn.state==='hold'?'Hold '+side+' · '+Math.round(turn.amount*100)+'%':
      turn.state==='return'?'Return to center':now-gestureAt<1050?lastGesture:
      turn.state==='ready'?'Tilt left or right':'Find the center';
  }
  status(cue);
}
function stopCamera(reason='Camera stopped.',notifyServer=true){
  if(!session)return;
  const old=session;session=null;
  if(notifyServer)void post('/stop',{}, {keepalive:true}).catch(()=>{});
  old.abort();signal=null;lastValid=-Infinity;waiting=false;turn.clear();
  if(s.mode==='fly')manualPause=true;
  manual('Keyboard control');status('');display();announce(reason);
}
on('goLive',async()=>{
  check();if($('goLive').disabled)return;
  const controller=new AbortController();
  session=controller;
  const request=post('/start',{key:$('key').value.trim(),adult:true,consent:true,free:true,id:$('device').value},{signal:controller.signal});
  $('key').value='';$('setup').close();lost('Starting SmartSpectra…');
  try{
    const r=await request;
    if(!r.ok){
      if(controller===session)stopCamera(r.status===409?'A session is still open. Wait a moment and try again.':'Could not start. Check setup.',false);
      return;
    }
    let buf='';
    const reader=r.body.pipeThrough(new TextDecoderStream()).getReader();
    while(session===controller){
      const {done,value}=await reader.read();if(done)break;
      buf+=value;const rows=buf.split('\n');buf=rows.pop();
      for(const row of rows) if(row && session===controller)incoming(JSON.parse(row));
    }
  }catch{ /* never expose raw SDK errors or keys */ }
  finally{if(session===controller)stopCamera('Camera connection ended.');}
});
let recording;
function endClip(){
  if(!recording)return;
  const r=recording;recording=undefined;clearTimeout(r.timer);
  if(r.rec.state!=='inactive')r.rec.stop();
  for(const track of r.stream.getTracks())track.stop();
  set('record','Record stage');$('record').classList.remove('rolling');
}
function stampClip(now){
  if(!recording)return;
  let text=s.mode==='fly'?held.has(-1)?'Bank left':held.has(1)?'Bank right':s.flight.done?'Landed':'Level':now-lastAction<1300?manualCue:'Arrow keys to turn';
  const manualOverride=now-lastAction<1000||held.size>0;
  drawStudio(recording.ctx,s,{method:session?'sensor':'manual',tracking:!!signal,
    angle:signal?.angle||0,threshold:threshold(),cue:session?(manualOverride?'Manual · '+manualCue:cue):text});
  set('record','Stop clip · '+Math.floor((now-recording.start)/1000)+'s');
}
if(globalThis.MediaRecorder&&$('paper').captureStream){
  $('record').hidden=false;
  on('record',()=>recording?endClip():modal('capture'));
  on('startClip',()=>{
    $('capture').close();
    const surface=document.createElement('canvas');surface.width=1280;surface.height=720;
    let stream;
    try{
      stream=surface.captureStream(25);
      const type=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
      if(!type)throw Error();
      const rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:3400000});
      const chunks=[];
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      rec.onstop=()=>{
        if(!chunks.length){announce('No recording. Check browser support.');return;}
        const blob=new Blob(chunks,{type:rec.mimeType}),url=URL.createObjectURL(blob);
        const a=document.createElement('a');a.href=url;
        a.download='crease-pilot-'+Date.now()+(type.includes('mp4')?'.mp4':'.webm');a.click();
        setTimeout(()=>URL.revokeObjectURL(url),45000);announce('Stage clip ready. Check your downloads.');
      };
      rec.onerror=()=>{endClip();announce('Recording error. Try another browser.');};
      rec.start(500);recording={stream,rec,start:performance.now(),ctx:surface.getContext('2d'),timer:setTimeout(endClip,75000)};
      $('record').classList.add('rolling');stampClip(performance.now());
    }catch{stream?.getTracks().forEach(t=>t.stop());announce('Could not record here. Try another browser.');}
  });
}
function quiet(){
  held.clear();turn.clear();endClip();stopCamera('The camera stops when the tab is hidden.');
  if(s.mode==='fly')manualPause=true;
  $('key').value='';check();display();
}
window.addEventListener('pagehide',quiet);
document.addEventListener('visibilitychange',()=>document.hidden?quiet():display());
function duration(){return s.step===1?4.25:2.75;}
let last=0;
function frame(now){
  requestAnimationFrame(frame);
  if(now-last<(recording?33:16)||document.hidden)return;
  const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;
  if(signal&&now-lastValid>400)lost('Waiting for a fresh sample');
  if(!s.paused){
    s.t+=dt;
    if(s.mode==='fly'){
      const f=s.flight,done=f.done;
      const steer=held.size?Number(held.has(1))-Number(held.has(-1)):signal?bankInput(signal.angle,threshold()):0;
      f.update(dt,steer);
      if(f.done&&!done){turn.clear();display();}
    } else if(s.step&&s.progress<1){
      playTime+=dt;s.progress=Math.max(0,Math.min(1,(playTime-.32)/duration()));
      $('scrub').value=s.progress*1000;
      if(s.progress>=1)pauseState();
    }
  }
  ctx.setTransform(1.5,0,0,1.5,0,0);
  drawStage(ctx,s);stampClip(now);
}
page(0);requestAnimationFrame(frame);
if(location.protocol!=='file:' && !globalThis.CREASE_OFFLINE){
  fetch('/capabilities',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(info=>{
    if(typeof info.preview==='boolean')caps=info;
  }).catch(()=>{});
}
