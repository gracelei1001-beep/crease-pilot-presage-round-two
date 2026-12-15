import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {serve} from '../server.mjs';
const require=createRequire(import.meta.url);
const api=require('@smartspectra/node-sdk');
const version=api.SmartSpectraSDK.version;
assert.equal(version,require('@smartspectra/node-sdk/package.json').version);
assert.equal(typeof api.MetricType.FACE_LANDMARKS,'number');
assert.equal(typeof api.SmartSpectraSDK.prototype.useCamera,'function');
assert.equal(typeof api.SmartSpectraSDK.prototype.stopAsync,'function');
assert.equal(typeof api.SmartSpectraSDK.prototype.destroy,'function');
const app=await serve({preview:true});
try {
  assert.match(await (await fetch(app.origin)).text(),/Crease Pilot/);
  assert.deepEqual(await (await fetch(app.origin+'/capabilities')).json(),{preview:true,hasKey:false,seconds:180});
  console.log('SDK '+version+' loaded. Loopback preview ready. No key, session or camera used.');
} finally {app.close();}
