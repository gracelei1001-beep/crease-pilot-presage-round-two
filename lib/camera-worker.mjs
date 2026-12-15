// A camera session is a short-lived child process. No local profiles or frame logs.
import { createRequire } from 'node:module';
import { startSource } from './sensor.mjs';
const require = createRequire(import.meta.url);
let source, quitting = false, opened = false;
const send = msg => { if (process.connected && !quitting) process.send(msg); };
async function finish(message) {
  if (quitting) return;
  if (message) send({state:'error',hint:message});
  quitting = true;
  const limit = setTimeout(()=>process.exit(1),1800);
  try { await source?.stop(); } catch { /* exit still releases the OS handle */ }
  clearTimeout(limit);
  process.exit(0);
}
process.on('disconnect',()=>finish());
process.on('SIGTERM',()=>finish());
process.on('uncaughtException',()=>finish('Camera stopped unexpectedly.'));
process.on('unhandledRejection',()=>finish('Camera session stopped.'));
process.on('message',msg=>{
  if (quitting) return;
  if (msg.type==='stop') return void finish();
  if (msg.type==='center') return source?.center();
  if (msg.type !== 'open' || opened) return;
  opened = true;
  try {
    const api=require('@smartspectra/node-sdk');
    source=startSource(api,{key:msg.key,cameraId:msg.id},send,message=>queueMicrotask(()=>finish(message)));
  } catch { void finish('The SDK could not open this camera. Check your key and camera permissions.'); }
  msg.key = '';
});
