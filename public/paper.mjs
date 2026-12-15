// All faces start as one A4 rectangle. Successive cuts at each crease
// make the parts rotate around their common hinge without stretching.
export const length = Math.sqrt(8);
const H=length, PI=Math.PI, s=Math.sin, c=Math.cos;
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const d2=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const at=(a,b,t)=>a.map((x,i)=>x+t*(b[i]-x));
const ref=(x,y)=>[x,y,0];
export const palette=['#fff8df','#d4e3f3','#ff713c','#253458','#f5a466'];
// Cut colored stripes on the original sheet as separate faces. Markings
// follow the paper into and through each fold, and wrap around the wing tips.
function sheet() {
  const pieces=[];
  for (const sign of [-1,1]) {
    const bands=[0,.89,.928,.94,1];
    for(let i=0;i<4;i++) {
      const a=sign*bands[i],b=sign*bands[i+1];
      pieces.push({v:[ref(a,0),ref(b,0),ref(b,H),ref(a,H)],color:[0,2,0,2][i],
        layer:0,side:sign,rev:false});
    }
  }
  return pieces;
}
export function split(v, dist) {
  const inner=[],outer=[];
  for(let i=0;i<v.length;i++){
    const a=v[i], b=v[(i+1)%v.length], u=dist(a), w=dist(b);
    if(u<=1e-8)inner.push(a);
    if(u>=-1e-8)outer.push(a);
    if((u>1e-8&&w< -1e-8)||(u< -1e-8&&w>1e-8)){
      const p=at(a,b,u/(u-w));inner.push(p);outer.push(p);
    }
  }
  return [inner,outer];
}
export function flap(faces,angle,turn) {
  const cos=c(angle),sin=s(angle),out=[];
  for (const f of faces){
    const side=f.side;
    const dist=p=>side*p[0]*cos-p[1]*sin;
    const [inside,outside]=split(f.v, dist);
    if(inside.length>2)out.push({...f,v:inside});
    if(outside.length>2){
      const phi=typeof turn==='number'?turn:turn(side);
      const rot=outside.map(p=>{
        const d=dist(p),along=p[1]*cos+side*p[0]*sin;
        return [side*(along*sin+d*c(phi)*cos),along*cos-d*c(phi)*sin,d*s(phi)];
      });
      out.push({...f,v:rot,rev:phi>PI/2?!f.rev:f.rev,
        layer:phi>PI/2? 2+2*angle-f.layer*.3:f.layer});
    }
  }
  return out;
}
export function foldShape(step,t=1,flight=false){
  const a=sheet(),p=clamp(t);
  if(step===1)return flap(a,0,side=>side>0?PI*Math.min(ease(p*2.6),ease((1-p)*2.6)):0);
  let faces=flap(a,PI/4,step===2?side=>PI*ease((p-(side===1?.23:0))/.77):PI);
  if(step===2)return faces;
  faces=flap(faces,PI/8,step===3?side=>PI*ease((p-(side===1?.23:0))/.77):PI);
  if(step===3)return faces;
  const spine=PI*.494*(step===4?ease(p):1);
  const wingAngle=step<=4?0:step===5?PI*.24*ease(p):PI*(.24+.285*ease(p));
  if(step>=5) faces=flap(faces,Math.atan2(.22,H),wingAngle);
  return faces.map(f=>({...f,v:f.v.map(([x,y,z])=>{
    const a=Math.abs(x);
    const worldX=f.side*(a*c(spine)+z*s(spine));
    const worldZ=-a*s(spine)+z*c(spine);
    return flight?[worldX,y-H*.57,worldZ]:[worldX,y,worldZ];
  })}));
}
export function planeArea(v) {
  let value=0;
  for(let i=2;i<v.length;i++){
    const [x,y,z]=v[i-1].map((n,j)=>n-v[0][j]);
    const [a,b,h]=v[i].map((n,j)=>n-v[0][j]);
    value+=Math.hypot(y*h-z*b,z*a-x*h,x*b-y*a)/2;
  }
  return value;
}
export function drawPath(ctx,points,fill,stroke,width=1) {
  if(!points.length)return;
  ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
  for(let j=1;j<points.length;j++)ctx.lineTo(points[j][0],points[j][1]);
  ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();}
}
function normalLight(v){
  for(let i=2;i<v.length;i++){
    const [x,y,z]=v[i-1].map((n,j)=>n-v[0][j]),[a,b,h]=v[i].map((n,j)=>n-v[0][j]);
    let u=y*h-z*b,w=z*a-x*h,q=x*b-y*a;
    const len=Math.hypot(u,w,q);
    if(len<1e-6)continue;
    const d=(q<0?-1:1)/len;
    return clamp((-.36*u-.43*w+.82*q)*d);
  }
  return .4;
}
export function paintPaper(ctx,faces,project,opts={}){
  const projected=faces.map(f=>{
    const v=f.v.map(project);
    const center=v.reduce((a,q)=>a+q[2],0)/v.length;
    const d=normalLight(v);
    const zspan=Math.max(...v.map(p=>p[2]))-Math.min(...v.map(p=>p[2]));
    const lift=f.layer*(opts.layerShift??.025);
    return {...f,v,depth:center+lift,light:d,zspan};
  }).sort((a,b)=>a.depth-b.depth);
  if(opts.shadow){
    ctx.save();
    ctx.fillStyle='rgba(2,20,50,.20)';
    for(const face of projected)drawPath(ctx,face.v.map(([x,y,z])=>[x+10+z*.04,y+18+z*.15]),ctx.fillStyle);
    ctx.restore();
  }
  ctx.lineJoin='round';
  for (const f of projected) {
    if (f.v.length<3 || d2(f.v[0],f.v[1])<.00001)continue;
    const color=f.color===0?(f.rev?'#dfedfa':'#fffbee'):palette[f.color];
    drawPath(ctx,f.v,color,color,opts.width??1.1);
    const shade=clamp((1-f.light)*.64-.075,0,.55);
    if(shade>.001)drawPath(ctx,f.v,'rgba(26,50,90,'+shade+')');
    if(f.color===0 && !opts.smooth) drawPath(ctx,f.v,null,'rgba(22,56,106,0.32)',opts.width??1);
  }
}
export function sheetProjection({x,y,scale,yaw=0,pitch=0,roll=0}) {
  return ([px,py,pz=0])=>{
    const ty=py-H/2;
    const a=px*c(yaw)+pz*s(yaw), b=-px*s(yaw)+pz*c(yaw);
    const v=ty*c(pitch)-b*s(pitch), z=ty*s(pitch)+b*c(pitch);
    return [x+scale*(a*c(roll)-v*s(roll)),y+scale*(a*s(roll)+v*c(roll)),z*scale];
  };
}
