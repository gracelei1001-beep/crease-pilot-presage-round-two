import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fork,spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

const require = createRequire(import.meta.url);
const files = new Map([
  ['/', 'text/html'], ['/app.css','text/css'], ['/app.mjs','text/javascript'],
  ['/controls.mjs','text/javascript'], ['/art.mjs','text/javascript'],
  ['/flight.mjs','text/javascript'], ['/paper.mjs','text/javascript'],
  ['/studio.mjs','text/javascript'],
  ['/terms.html','text/html'], ['/grotesk.woff2','font/woff2'],
  ['/plex.woff2','font/woff2'], ['/mark.svg','image/svg+xml']
]);
const headers = {
  'Content-Security-Policy':"default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; media-src 'self' blob:",
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
  'X-Content-Type-Options':'nosniff', 'X-Frame-Options':'DENY',
  'Referrer-Policy':'no-referrer', 'Cache-Control':'no-store',
  'Cross-Origin-Resource-Policy':'same-origin'
};
function runtime() {
  const env = {...process.env};
  for (const k of Object.keys(env)) if (/SECRET|TOKEN|KEY|PASSWORD|CREDENTIAL/i.test(k)) delete env[k];
  return fork(new URL('./lib/camera-worker.mjs',import.meta.url),[],{
    stdio:['ignore','ignore','ignore','ipc'], execArgv:[], env, windowsHide:true
  });
}
async function body(req){
  let raw = '';
  for await (const chunk of req) {
    raw += chunk.toString();
    if (raw.length>2200) throw new Error('size');
  }
  return JSON.parse(raw);
}
export async function serve({preview=false,spawnWorker=runtime,lifetime=180000,port=0,envKey=process.env.SMARTSPECTRA_API_KEY}={}) {
  let session, origin, host;
  const server=createServer(async(req,res)=>{
    const end=(code,body='')=>{res.writeHead(code,{...headers,'Content-Type':'application/json'});res.end(body);};
    if(req.headers.host!==host || (req.headers.origin && req.headers.origin!==origin)
      || ['cross-site','same-site'].includes(req.headers['sec-fetch-site'])) return end(403);
    const url=req.url;
    try {
      if(req.method==='GET' && files.has(url)){
        const bytes=await readFile(new URL('./public/'+(url==='/'?'index.html':url.slice(1)),import.meta.url));
        res.writeHead(200,{...headers,'Content-Type':files.get(url)});res.end(bytes);return;
      }
      if(req.method==='GET' && url==='/capabilities') return end(200,JSON.stringify({preview,hasKey:!preview&&!!envKey,seconds:Math.round(lifetime/1000)}));
      if(preview || req.method!=='POST' || req.headers.origin!==origin || req.headers['x-crease']!=='1' ||
         req.headers['content-type']!=='application/json') return end(403);
      if (url==='/center') { session?.center(); return end(204); }
      if (url==='/stop') { session?.stop(); return end(204); }
      if (session) return end(409);
      if (url==='/devices') {
        try {
          const api=require('@smartspectra/node-sdk');
          const devices=api.SmartSpectraSDK.availableCameras();
          return end(200,JSON.stringify(devices.map(({id,name})=>({id,name}))));
        } catch { return end(503); }
      }
      if(url!=='/start') return end(404);
      const data=await body(req);
      if(!data || data.adult!==true || data.consent!==true || data.free!==true) return end(403);
      const key=envKey || data.key;
      if(typeof key!=='string' || !key.trim() || key.length>1200 || typeof data.id!=='string' || data.id.length>650) return end(400);
      if(session || res.destroyed) return end(409);
      const worker=spawnWorker();
      let active=true, ended=false, hardStop, limit;
      res.writeHead(200,{...headers,'Content-Type':'application/x-ndjson'});
      res.write(JSON.stringify({state:'starting'})+'\n');
      const stop=hint=>{
        if (!active) return;
        active=false; clearTimeout(limit);
        if (!res.destroyed) res.end(JSON.stringify({state:'off',hint})+'\n');
        if (worker.connected) worker.send({type:'stop'},()=>{});
        hardStop=setTimeout(()=>{ if(!ended) worker.kill(); },2200);
        hardStop.unref();
      };
      const release=()=>{
        if(ended) return;
        ended=true;
        stop('Camera stopped.');
        clearTimeout(hardStop);
        if (session?.worker===worker) session=null;
      };
      session={worker,stop,center(){if(active&&worker.connected)worker.send({type:'center'},()=>{});}};
      worker.on('message',m=>{
        if(!active || !m || res.destroyed) return;
        if (m.state==='error') return stop(m.hint);
        // Allow-list outbound fields. Neither imagery nor landmark vectors leave this worker.
        const {state,hint,angle,time,progress}=m;
        if (['center','tracking','align'].includes(state))
          res.write(JSON.stringify({state,hint,angle,time,progress})+'\n');
      });
      worker.once('exit',release);
      worker.once('error',()=>{stop('SDK process unavailable.');if(!worker.pid) release();});
      res.once('close',()=>stop());
      limit=setTimeout(()=>stop('Session limit reached. Start manually for another session.'),lifetime);
      worker.send({type:'open',key:key.trim(),id:data.id},err=>{if(err) stop('Could not start SDK.');});
      data.key='';
    } catch {
      if(!res.headersSent) end(400);
      else res.destroy();
    }
  });
  server.on('clientError',(_,socket)=>socket.destroy());
  await new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(port,'127.0.0.1',()=>{
      host='127.0.0.1:'+server.address().port;origin='http://'+host;resolve();
    });
  });
  return {origin,close(){session?.stop();server.closeAllConnections();server.close();}};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const run=await serve({preview:process.argv.includes('--preview')});
  console.log('Crease Pilot   '+run.origin+'   |   Ctrl+C to close');
  if(process.argv.includes('--open')){
    const [command,argv]=process.platform==='win32'
      ? ['rundll32.exe',['url.dll,FileProtocolHandler',run.origin]]
      : [process.platform==='darwin'?'open':'xdg-open',[run.origin]];
    spawn(command,argv,{windowsHide:true,stdio:'ignore'}).on('error',()=>console.log('Open the printed local URL manually.')).unref();
  }
  process.once('SIGINT',run.close);process.once('SIGTERM',run.close);
}
