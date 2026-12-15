import { clamp,ease,drawPath,foldShape,paintPaper,sheetProjection,length as H } from './paper.mjs';
import { paintFlight } from './flight.mjs';
export const W=1000, HGT=670;
const TAU=Math.PI*2;
export const deck=[
  ['Paper aircraft workshop','Fold it.','Then fly it.','One sheet of paper. Six folds. A tiny flight course. Turn the page with a tilt of your head while both hands hold the paper.','Start folding','1 sheet of A4 or Letter paper'],
  ['Step 01  /  06','Make a','center line.','Stand the paper upright. Bring the right edge to the left, press the fold, then open the sheet again.','Next fold','Match the long edges.'],
  ['Step 02  /  06','Bring in','the corners.','Fold both top corners in so the two short edges meet on the center crease. Keep the bottom flat.','Next fold','Leave no gap at the tip.'],
  ['Step 03  /  06','Sharpen','the nose.','Fold each sloping edge in to meet the center line again. Hold the tip still while you press outwards.','Next fold','Keep both sides even.'],
  ['Step 04  /  06','Close the','spine.','Fold the entire glider in half away from you along its center line. The folded triangles stay on the outside.','Next fold','Line up the tail corners.'],
  ['Step 05  /  06','Shape','the wings.','Pinch the tip. At the tail, leave a finger’s width of paper beside the spine. Fold each wing out along that line.','Next fold','Repeat on the other side.'],
  ['Step 06  /  06','Open for','flight.','Lift the wings until they are nearly level, with both tips just a little higher than the middle. Hold the glider by the spine.','Start flight','Fly the paper model on screen.']
];
export const short=['Crease','Corners','Nose','Spine','Wings','Open'];
export function label(ctx,text,x,y,size=15,color='#fff',align='left',font='Plex'){
  ctx.font=(font==='Grotesk'?'bold ':'')+size+'px '+font+', sans-serif';
  ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(text,x,y);
}
export function line(ctx,pts,color,width=2,dash=[]){
  ctx.save();ctx.beginPath();ctx.moveTo(...pts[0].slice(0,2));
  for (const p of pts.slice(1))ctx.lineTo(...p.slice(0,2));
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.restore();
}
export function disc(ctx,x,y,r,bg){
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=bg;ctx.fill();
}
function arrows(ctx,a,b,flip=1) {
  const [x,y]=a,[t,u]=b;
  const k=(x+t)/2+flip*(u-y)*.39, l=(y+u)/2-flip*(t-x)*.39;
  ctx.save();ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(k,l,t,u);
  ctx.strokeStyle='#ffac61';ctx.lineWidth=5;ctx.stroke();
  const z=Math.atan2(u-l,t-k);
  ctx.translate(t,u);ctx.rotate(z);drawPath(ctx,[[3,0],[-18,-10],[-15,0],[-18,10]],'#ffac61');ctx.restore();
}
function blueprint(ctx,show=true) {
  ctx.fillStyle='#1749aa';ctx.fillRect(0,0,W,HGT);
  if(!show)return;
  ctx.beginPath();
  for(let i=20;i<W;i+=32) {ctx.moveTo(i,0);ctx.lineTo(i,HGT);}
  for(let i=14;i<HGT;i+=32){ctx.moveTo(0,i);ctx.lineTo(W,i);}
  ctx.strokeStyle='rgba(184,222,255,.12)';ctx.lineWidth=1;ctx.stroke();
  ctx.beginPath();
  for(let i=20;i<W;i+=160) for(let j=14;j<HGT;j+=160) {
    ctx.moveTo(i-4,j);ctx.lineTo(i+4,j);ctx.moveTo(i,j-4);ctx.lineTo(i,j+4);
  }
  ctx.strokeStyle='rgba(193,225,255,.36)';ctx.stroke();
}
function tick(ctx,x,y,flip) {
  for(let i=0;i<=40;i++){
    const at=y+i*12.5;
    line(ctx,[[x,at],[x+flip*(i%4===0?13:6),at]],i%4===0?'#a3c8fd':'#6592d4',1.4);
  }
}
function intro(ctx,time,reduced){
  const t=reduced?0:time;
  // Editorial drafting marks surround the same geometry used in the final step.
  ctx.save();
  ctx.translate(510,323);
  for(const r of [205,275,360]) {
    ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.strokeStyle='#729fe16b';ctx.lineWidth=1.3;
    ctx.setLineDash(r===275?[7,9]:[]);ctx.stroke();
  }
  ctx.restore();
  ctx.save();ctx.setLineDash([13,12]);ctx.lineDashOffset=-t*29;
  ctx.beginPath();ctx.moveTo(-6,499);ctx.bezierCurveTo(200,530,263,376,150,404);
  ctx.bezierCurveTo(31,440,162,636,349,501);ctx.strokeStyle='#e2f4fa';ctx.lineWidth=3;ctx.stroke();ctx.restore();
  disc(ctx,144,501,6,'#ff9358');
  const bob=13*Math.sin(t*1.35),roll=.93+Math.sin(t*.8)*.047;
  const project=sheetProjection({x:520,y:319+bob,scale:245,pitch:-.61,yaw:.22+Math.cos(t)*.115,roll});
  const faces=foldShape(6,1);
  ctx.save();ctx.translate(16,41-bob*.3);
  for(const f of faces.filter(f=>f.color===0&&f.layer===0))drawPath(ctx,f.v.map(project),'#0d358e');
  ctx.restore();
  paintPaper(ctx,faces,project,{width:1.15});
  const nose=project([0,0,0]);
  disc(ctx,nose[0],nose[1],4,'#ff915c');
  const elbow=[nose[0]-53,nose[1]-41];
  line(ctx,[nose,elbow,[elbow[0]-116,elbow[1]]],'#eaf6ffbd',1.7);
  label(ctx,'NOSE',elbow[0]-112,elbow[1]-9,15,'#f4faff');
  const wing=project([-.73,2.6,-.07]);
  line(ctx,[[wing[0],wing[1]],[wing[0]-44,wing[1]-74],[wing[0]-145,wing[1]-74]],'#eaf6ffbf',1.7);
  label(ctx,'WING',wing[0]-139,wing[1]-83,15,'#f4faff');
  disc(ctx,wing[0],wing[1],4,'#ff955e');
}
const rotation=(step,p)=>({
  x:500,y:335,scale:step===4?166:step===6?172:173,
  roll:step===4?-.36*ease(p):step===5?-.36:step===6?-.36+ease(p)*.36:0,
  pitch:step===4?-.19*ease(p):step===5?-.19:step===6?-.19-.27*ease(p):0,
  yaw:step<4?0:step===4?1.17*ease(p):step===5?1.17-.68*ease(p):.49*(1-ease(p))});
export function mini(ctx,i,w=150,h=92) {
  const p=i===1?.31:i===4?.82:1;
  const basis=rotation(i,p);
  const project=sheetProjection({...basis,x:w*.50,y:h*.51,scale:h*.275,roll:.19,pitch:-.1});
  paintPaper(ctx,foldShape(i,p),project,{width:.9});
}
function diagram(ctx,i,p) {
  const project=sheetProjection(rotation(i,p));
  paintPaper(ctx,foldShape(i,p),project,{shadow:true,width:1.2});
  if(i<=3){
    line(ctx,[project([0,0]),project([0,H])],'#2963ba',2.5,[10,7]);
    if(i===1&&p<.95)arrows(ctx,[636,366],[357,366],-1);
    if(i>=2){
      for (const side of [-1,1]){
        const y=i===2?1:1+Math.SQRT2;
        line(ctx,[project([0,0]),project([side,y])],'#122759',2.5,[11,8]);
        if(p<.64) {
          if (i===2) arrows(ctx,[500+side*160,97],[500+side*9,243],-side);
          else arrows(ctx,[500+side*145,268],[500+side*10,340],-side);
        }
      }
    }
  }
  if(i===4&&p<.6){
    for(const side of [-1,1])arrows(ctx,[500+side*125,366],[500+side*43,343],side);
  }
  if(i===5){
    line(ctx,[project([0,0]),project([0,H,-.22])],'#ff8f4f',3,[10,7]);
    if(p<.73)arrows(ctx,[356,544],[555,541]);
  }
  if(i===6&&p<.65){
    arrows(ctx,[411,472],[274,395],-1);
    arrows(ctx,[575,476],[711,402]);
  }
}
export function drawStage(ctx,s) {
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  if (s.mode==='fly') {paintFlight(ctx,s);ctx.restore();return;}
  blueprint(ctx,!s.reduced);
  const i=s.step;
  if(!s.reduced){tick(ctx,0,85,1);tick(ctx,W,85,-1);}
  if(i===0)intro(ctx,s.t,s.reduced);
  else diagram(ctx,i,s.progress);
  const color='#e0edff';
  label(ctx,i?'FOLD 0'+i+'   /   '+short[i-1].toUpperCase():'FIG. 01   /   THE DART',35,46,18,color);
  if(i){
    const wide=i<4;
    label(ctx,wide?'TOP VIEW':i===6?'WING VIEW':'SIDE VIEW',965,46,16,color,'right');
    line(ctx,[[35,622],[75,622]],'#ff9250',2.7,[8,6]);
    label(ctx,i<=3?'CREASE LINE':'FOLD GUIDE',88,628,15,color);
    label(ctx,Math.round(s.progress*100)+'%',962,627,15,color,'right');
    if(s.progress>=.985 && i===6) label(ctx,'READY',508,628,16,color,'center');
  } else {
    label(ctx,'A4  /  LETTER',965,46,17,color,'right');
    label(ctx,'01 SHEET     00 CUTS',35,628,17,color);
    label(ctx,'✳',946,631,32,'#ff965b','center');
  }
  ctx.restore();
}
