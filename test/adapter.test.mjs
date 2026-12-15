import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {createRequire} from 'node:module';
import {startSource} from '../lib/sensor.mjs';
const require=createRequire(import.meta.url);
const api=require('@smartspectra/node-sdk');
const {Metrics}=require('@smartspectra/node-sdk/messages');

// Real encoder, decoder and enum contracts, inert capture lifecycle.
// No SDK session, billing, network request, camera or keys in tests.
function adapter(){
  let instance;
  class Stub extends EventEmitter{
    constructor(conf){super();this.conf=conf;instance=this;}
    useCamera(c){this.cam=c;}
    start(){this.opens=1;}
    async stopAsync(){this.stops=(this.stops||0)+1;}
    async destroy(){this.destroyed=true;}
  }
  const signals=[],failures=[];
  const source=startSource({...api,SmartSpectraSDK:Stub},{key:'synthetic',cameraId:'mock'},
    x=>signals.push(x),x=>failures.push(x));
  const frame=(ms,deg=0)=>{
    const value=Array.from({length:12},(_,i)=>{
      const t=i*Math.PI/6+deg*Math.PI/180;
      return {x:Math.cos(t)+1.5,y:Math.sin(t)+1.5};
    });
    const row={timestamp:ms*1000,value,stable:true};
    const payload={face:{landmarks:[row]}};
    assert.equal(Metrics.verify(payload),null);
    instance.emit('metrics',Metrics.encode(payload).finish(),ms*1000);
  };
  return {instance,signals,failures,frame,...source};
}
test('camera requests only face landmarks and never a preview or telemetry',async()=>{
  const a=adapter();
  assert.deepEqual(a.instance.conf.requestedMetrics,[api.MetricType.FACE_LANDMARKS]);
  assert.equal(a.instance.conf.enableTelemetry,false);
  assert.equal(a.instance.conf.enableAccumulatedOutput,false);
  assert.equal(a.instance.conf.logLevel,api.SmartSpectraLogLevel.kNone);
  assert.deepEqual(a.instance.cam,api.CameraSelection.byId('mock'));
  assert.equal(a.instance.listenerCount('videoOutput'),0);
  await Promise.all([a.stop(),a.stop()]);
  assert.equal(a.instance.stops,1);assert.equal(a.instance.destroyed,true);
  a.frame(1400);assert.equal(a.signals.length,0);
});
test('SDK protobuf packet becomes signed roll degrees and relative timing only',async()=>{
  const a=adapter();
  for(let t=100;t<1300;t+=100)a.frame(t);
  a.frame(1300,-14);a.frame(1400,-14);a.frame(1400,-14);
  assert.equal(a.signals.length,14);
  const reading=a.signals.at(-1);assert.equal(reading.time,1400);
  assert.equal(reading.state,'tracking');assert.ok(reading.angle>11&&reading.angle<15);
  assert.deepEqual(Object.keys(reading).sort(),['angle','state','time']);
  assert.deepEqual(a.failures,[]);
  a.center();a.frame(1500,-12);assert.equal(a.signals.at(-1).state,'center');
  await a.stop();
});
test('a new face interrupts calibration and multiple faces end capture',async()=>{
  const a=adapter();a.frame(1);
  a.instance.emit('validationStatus',api.ValidationCode.kNoFaceFound);
  a.frame(500);assert.equal(a.signals.at(-1).state,'align');
  a.instance.emit('validationStatus',api.ValidationCode.kOk);
  a.frame(1000);assert.equal(a.signals.at(-1).progress,0);
  a.instance.emit('validationStatus',api.ValidationCode.kMultipleFacesFound);
  assert.match(a.failures[0],/More than one/);await a.stop();
});
test('unknown SDK error messages cannot leak raw information',async()=>{
  const a=adapter();
  a.instance.emit('error',999,'secret');
  assert.equal(a.failures.length,1);
  assert.doesNotMatch(a.failures[0],/secret/);await a.stop();
});
