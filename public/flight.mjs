import {course} from './controls.mjs';
import {foldShape,paintPaper,clamp,drawPath} from './paper.mjs';
import {label,disc,line} from './art.mjs';

const horizon=245, body=foldShape(6,1,true);
// The gate centers and their collision planes use the same time-to-contact.
// One unit of lateral travel is the same length on both sides of the course.
function view(x,t) {
  const scale=1/(1+Math.max(-.46,t)*.82);
  return [500+134*x*scale,horizon+255*scale,115*scale];
}
function hills(ctx,s,y,color,a,off) {
  const points=[[0,y+80]];
  for(let x=-80;x<1130;x+=53) points.push([x, y-a*(.75+.5*Math.sin((x+off)*.017)+.4*Math.cos((x-off)*.029))]);
  drawPath(ctx,[...points,[1100,y+80]],color);
}
function hoop(ctx,j,rem) {
  const [x,y,r]=view(course[j],rem);
  ctx.lineWidth=Math.max(3,r*.117);
  ctx.strokeStyle=j%2===0?'#ff642c':'#ffd046';
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.setLineDash([r*.155,r*.49]);ctx.strokeStyle='#fff8df';ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
  if(r>40 && rem>0){
    disc(ctx,x,y-r-8-r*.09,r*.18,'#162e46');
    label(ctx,String(j+1),x,y-r-8-r*.035,r*.17,'#fff','center');
  }
}
export function paintFlight(ctx,state) {
  const f=state.flight, clock=f.time;
  const gradient=ctx.createLinearGradient(0,0,0,288);
  gradient.addColorStop(0,'#1960ba');gradient.addColorStop(.73,'#95d6f9');gradient.addColorStop(1,'#fcf6de');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,1000,670);
  disc(ctx,765,151,55,'#ffe29a');
  for(const [x,y,z] of [[100,168,2.3],[670,76,.8],[850,178,.9],[240,127,.7]]) {
    const a=x-Math.sin(clock*.15+x)*18;
    drawPath(ctx,[[a-48*z,y],[a-10*z,y-5*z],[a+12*z,y-14*z],[a+23*z,y-14*z],[a+55*z,y]],'#fffae7');
  }
  hills(ctx,clock,258,'#87abc0',67,90+clock*.43);
  hills(ctx,clock,280,'#527f93',49,clock*1.5);
  ctx.fillStyle='#1c92bb';ctx.fillRect(0,270,1000,400);
  for (let i=0;i<83;i++){
    const d=((i*59.82+clock*20)%390)/390, y=270+399*d*d;
    const x=(i*172.2+3650+(i%2?1:-1)*d*365)%1050;
    line(ctx,[[x,y],[x+10+d*42,y]],i%2?'#b5f1fb70':'#0d5b894d',1+d*2);
  }
  for(const side of [-1,1]){
    const pts=[[500+side*35,270]];
    for(let i=1;i<=17;i++){
      const d=i/17;
      pts.push([500+side*(42+d*(630+96*Math.sin(d*13-clock*2))),270+d*d*230]);
    }
    drawPath(ctx,[...pts,[500+side*560,260]],'#427f73');
    drawPath(ctx,[[500+side*198,266],[500+side*500,220],[500+side*500,326]],'#245e58');
  }
  const n=f.crossings.length;
  for(let j=course.length-1;j>=n;j--){
    const rem=f.gateTime(j)-clock;
    if(rem<8)hoop(ctx,j,rem);
  }
  const rotation=f.bank;
  const co=Math.cos(rotation),si=Math.sin(rotation);
  const project=([x,y,z])=>{
    const lift=x*si-z*co;
    const horiz=x*co+z*si;
    const scale=89/(1-.1*y);
    return [500+f.x*134+horiz*scale,500+(y*.32+lift)*scale,y*scale-lift*scale*.4];
  };
  if(!state.reduced){
    for (const side of [-1,1]){
      const [x,y]=project([side*.74,1.06,0]);
      line(ctx,[[x,y],[x-side*28-f.bank*85,y+168]],'#ffffff6b',2.5);
    }
  }
  paintPaper(ctx,body,project,{width:1.12});
  if(n>0 && clock-f.gateTime(n-1)<.39)hoop(ctx,n-1,f.gateTime(n-1)-clock);
  label(ctx,'FLIGHT   /   01',35,45,17,'#fff');
  label(ctx,'GATES   '+f.hits+' / 8',965,45,17,'#fff','right');
  for(let i=0;i<8;i++)disc(ctx,500+(i-3.5)*25,40,6,i<n?(f.crossings[i]?'#faffbe':'#192845'):'#eaf3ff6b');
  if(Math.abs(f.flash)>.31) label(ctx,f.flash>0?'Through!':'Keep flying',500,154,36,'#0c2c55','center','Grotesk');
  if (state.paused||f.done){
    ctx.fillStyle='#071c4191';ctx.fillRect(0,0,1000,670);
    label(ctx,f.done?'Landed!':state.suspended?'Wings level':'Paused',500,312,74,'#fff','center','Grotesk');
    label(ctx,f.done?f.hits+' OF 8 GATES':state.suspended?'CENTER TO RESUME':'PRESS SPACE TO RESUME',500,367,22,'#fff','center');
  }
}
