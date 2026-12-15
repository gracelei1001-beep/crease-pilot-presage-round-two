import {drawStage,deck,label,line,disc} from './art.mjs';
export function copyFor(s) {
  if(s.mode==='fold') return deck[s.step];
  const f=s.flight;
  if(f.done) return ['Flight report','You flew','the dart.', 'You cleared '+f.hits+' of 8 gates. Try another run, or take your finished glider off the screen.','Fly again','Use a clear space for a real throw.'];
  return ['Flight school','Bank left.','Bank right.', 'Steer through the rings. Level your wings a little before the next gate. The glider keeps moving forward.',s.paused?'Resume':'Pause flight','8 gates over Lake Fold'];
}
function wrap(ctx,copy,x,y,width,size=23) {
  ctx.font=size+'px Grotesk, sans-serif';ctx.fillStyle='#39465b';ctx.textAlign='left';
  let row='';
  for(const word of copy.split(' ')) {
    const joined=row?row+' '+word:word;
    if(row && ctx.measureText(joined).width>width){ctx.fillText(row,x,y);row=word;y+=size*1.35;}
    else row=joined;
  }
  ctx.fillText(row,x,y);
}
// A closed drawing surface. No video element, DOM screenshot, API key or audio.
export function drawStudio(c,s,input) {
  const ink='#152335',blue='#1749aa',hot='#f66e33',muted='#48566b',green='#11654c';
  c.fillStyle='#f7f5ed';c.fillRect(0,0,1280,720);
  label(c,'Crease Pilot',38,60,36,ink,'left','Grotesk');
  label(c,'PAPER FLIGHT CLUB     /     01',1240,55,17,muted,'right');
  line(c,[[38,84],[1242,84]],'#c7c9c4',1.5);
  c.save();c.translate(38,122);c.scale(.792,.792);
  c.beginPath();c.rect(0,0,1000,670);c.clip();drawStage(c,s);c.restore();
  const [k,a,b,hint]=copyFor(s),x=866;
  label(c,k.toUpperCase(),x,146,17,blue);
  label(c,a,x,220,55,ink,'left','Grotesk');
  label(c,b,x,280,55,blue,'left','Grotesk');
  wrap(c,hint,x,329,378,22);
  const active=input.method==='sensor',fresh=active&&input.tracking;
  c.fillStyle='#e6e9e5';c.fillRect(x,474,376,178);
  disc(c,x+23,501,6,fresh?green:active?hot:muted);
  label(c,active?'SMARTSPECTRA  /  LANDMARKS':'KEYBOARD & BUTTONS',x+40,508,17,ink);
  if(active) {
    const angle=fresh?input.angle:0;
    const px=x+188+Math.max(-1,Math.min(1,angle/(input.threshold*1.7)))*144;
    line(c,[[x+44,555],[x+332,555]],'#a8b2bc',5);
    for(const side of [-1,1])line(c,[[x+188+side*84.7,545],[x+188+side*84.7,565]],blue,2);
    line(c,[[x+188,548],[x+188,562]],muted,2);
    disc(c,px,555,9,fresh?hot:muted);
    label(c,fresh?angle.toFixed(1)+'°':'—',x+188,593,18,ink,'center');
    label(c,input.cue,x+188,630,17,blue,'center');
  } else {
    label(c,input.cue||'Camera off',x+20,570,27,blue,'left','Grotesk');
    label(c,'CAMERA OFF    /    NO SDK SIGNAL',x+20,623,16,muted);
  }
  label(c,active?'Relative tilt   /   local processing':'Manual walkthrough',38,692,16,muted);
  label(c,'01   FOLD      02   FLY',1240,692,16,muted,'right');
}
