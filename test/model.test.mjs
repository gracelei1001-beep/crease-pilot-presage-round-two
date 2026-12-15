import test from 'node:test';
import assert from 'node:assert/strict';
import {unitShape,relativeTurn,NeutralRoll} from '../lib/roll.mjs';
import {PageTurn,bankInput,Run,course} from '../public/controls.mjs';
import {foldShape,planeArea,length} from '../public/paper.mjs';
import {copyFor} from '../public/studio.mjs';

function face(degrees,n=19,offset=0,scale=1){
  return Array.from({length:n},(_,i)=>{
    const t=2*Math.PI*i/n, a=degrees*Math.PI/180, x=.3*Math.cos(t),y=.39*Math.sin(t);
    return {x:.52+offset+scale*(x*Math.cos(a)-y*Math.sin(a)),y:.5+scale*(x*Math.sin(a)+y*Math.cos(a))};
  });
}
const point=(deg)=>({value:face(deg)});
function calibrated(){
  const r=new NeutralRoll();
  for(let i=0;i<=11;i++)r.read(point(0),i*100);
  assert.equal(r.ready,true);return r;
}
test('translation, scale and starting orientation cancel in the angle fit',()=>{
  for(const a of [-30,-14,-8,0,8,13,30]){
    const m=relativeTurn(unitShape(face(-4)),unitShape(face(a-4,19,.125,.62)));
    assert.ok(Math.abs(m.degrees-a)<1e-8);
    assert.ok(m.match>.9999);
  }
});
test('degenerate and non-finite shapes cannot become controls',()=>{
  for(const sample of [null,[],[{}],Array(10).fill({x:1,y:1}),[...face(2),{x:0,y:NaN}]]){
    assert.equal(unitShape(sample),null);
  }
  assert.equal(relativeTurn(unitShape(face(0,20)),unitShape(face(0,19))),null);
});
test('calibration needs time and frames, and movement resets it',()=>{
  const n=new NeutralRoll();
  for(let i=0;i<30;i++)assert.equal(n.read(point(0),i*10).state,'center');
  for(let i=3;i<=20;i++)assert.equal(n.read(point(12*(i%2)),i*100).state,'center');
  assert.equal(n.ready,false);
});
test('tracking drops stale, unstable and incompatible frames',()=>{
  for(const sample of [{stable:false,...point(0)},point(56),{reset:true},null,{value:face(0,31)}]){
    const n=calibrated();
    assert.equal(n.read(point(0),1100),null);
    assert.equal(n.read(sample,1200).state,'align');assert.equal(n.ready,false);
  }
  assert.equal(calibrated().read(point(0),1901).state,'center');
});
test('continuous tilt and return generate one action in each direction',()=>{
  for(const sign of [1,-1]){
    const r=calibrated(),g=new PageTurn(),turns=[];
    for(let i=0;i<75;i++){
      const t=1200+i*60;
      const a=r.read(point(i>=7&&i<32?-sign*14:0),t);
      const cmd=g.sample(a.angle,t);if(cmd)turns.push(cmd);
    }
    assert.deepEqual(turns,[sign]);
  }
});
test('looking down briefly, lost tracking, reversal and overdue return are ignored',()=>{
  for(const mode of ['brief','gap','reversal','overdue']){
    const g=new PageTurn();
    const events=[[0,0],[0,100],[0,210],[12,290],[12,520]];
    if(mode!=='brief')events.push([13,690],[13,820]);
    if(mode==='reversal')events.push([-12,835]);
    if(mode==='overdue')for(let i=9;i<32;i++)events.push([13,100*i]);
    events.push([0,mode==='brief'?540:mode==='overdue'?3200:mode==='gap'?1300:870]);
    for(const [a,t] of events)assert.equal(g.sample(a,t),0,mode);
  }
});
test('one sheet of paper keeps its area through every crease',()=>{
  for(let step=1;step<=6;step++)for(let i=0;i<=80;i++){
    const faces=foldShape(step,i/80);
    const total=faces.reduce((sum,f)=>sum+planeArea(f.v),0);
    assert.ok(Math.abs(total-length*2)<1e-7,'step '+step+' at '+i+' drifted '+total);
  }
});
test('the route is flyable with bounded discrete controls',()=>{
  assert.equal(bankInput(1,10),0);assert.equal(bankInput(75,8),1);assert.equal(bankInput(-30,12),-1);
  const run=new Run();
  for(let i=0;i<24*60&&!run.done;i++){
    const delta=(course[run.crossings.length]??0)-run.x-.4*run.vx;
    run.update(1/60,Math.abs(delta)<.05?0:Math.sign(delta));
  }
  assert.equal(run.done,true);assert.equal(run.hits,8);
  const t=run.time;run.update(.5,1);assert.equal(run.time,t);
  assert.equal(copyFor({mode:'fly',flight:run})[4],'Fly again');
});
test('time does not advance on invalid inputs and missed rings are recoverable',()=>{
  const r=new Run();r.update(1/60,NaN);r.update(-1,0);
  assert.equal(r.time,0);
  for(let i=0;i<240;i++)r.update(.1,0);
  assert.equal(r.crossings.length,8);assert.ok(r.hits>=2&&r.hits<8);r.reset();
  assert.equal(r.hits,0);assert.equal(r.done,false);
});
