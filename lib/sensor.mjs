import { NeutralRoll } from './roll.mjs';

export const reasons = {
  2:'The SDK rejected this key. Check your free developer account.',
  3:'The SDK could not configure face landmarks.',
  4:'The SDK reports no credits. Use the keyboard mode. No purchase is needed.',
  5:'Could not reach Presage. Check your connection.',
  6:'Presage is unavailable. Try the manual controls.',
  7:'Camera unavailable. Check the camera switch or try a different camera.',
  11:'The camera stream slowed down. Close other apps and try again.',
  13:'This key does not have access to face landmarks.',
  14:'Frame rate too low. Close other apps before trying again.'
};
export const hints = {
  1:'Look toward the camera',2:'Only one consenting adult in view, please',
  3:'Move to the center',4:'Adjust your distance',5:'Face a light',6:'Reduce glare',
  7:'Move a little farther back',10:'Adjusting camera',11:'Camera running slowly',
  12:'Hold still to calibrate',13:'Move back slightly',14:'Come a little closer',
  15:'Move lower',16:'Move higher',17:'Look straight ahead'
};

export function startSource(api, {key, cameraId}, emit, fail) {
  const roll = new NeutralRoll();
  let lastTick = -1, closed = false, stopping, blocked = false;
  const sdk = new api.SmartSpectraSDK({
    apiKey:key,
    requestedMetrics:[api.MetricType.FACE_LANDMARKS],
    enableTelemetry:false,
    enableAccumulatedOutput:false,
    logLevel:api.SmartSpectraLogLevel.kNone
  });
  function handleFailure(code) {
    if (!closed) fail(reasons[code] || 'Camera session ended. Use the manual controls.');
  }
  function stop() {
    if (stopping) return stopping;
    closed = true;
    roll.reset();
    stopping = (async()=>{
      try { await sdk.stopAsync(); } finally { await sdk.destroy(); }
    })();
    return stopping;
  }
  sdk.on('error',handleFailure);
  sdk.on('processingStatus',state=>{
    if (!closed && state===api.ProcessingStatus.kRunning) emit({state:'align',hint:'Look at the center of the screen'});
  });
  sdk.on('validationStatus',(code)=>{
    if (closed) return;
    // No continuity across a missing face, a second face or a failed check.
    blocked = code !== api.ValidationCode.kOk;
    if (blocked) {
      roll.reset();
      emit({state:'align',hint:hints[code] || 'Hold still in the center'});
      if (code === api.ValidationCode.kMultipleFacesFound) fail('More than one face detected. Camera off.');
    }
  });
  sdk.on('metrics',(bytes,eventUs)=>{
    if (closed || blocked) return;
    try {
      const rows = api.decodeMetrics(bytes).face?.landmarks || [];
      for (const row of rows) {
        const stamp = Number(row.timestamp) || Number(eventUs);
        if (!Number.isSafeInteger(stamp) || stamp <= lastTick) continue;
        lastTick = stamp;
        // Proto3 omits default scalars. An explicit unstable flag invalidates
        // a frame. For absent flags we still require repeated geometric agreement.
        const result = roll.read({value:row.value,reset:row.reset,
          stable:Object.hasOwn(row,'stable') ? row.stable : undefined},stamp / 1000);
        if (result) emit({...result, time:Math.round(stamp / 1000)});
      }
    } catch { roll.reset(); fail('Unreadable SmartSpectra packet. Camera off.'); }
  });
  try {
    sdk.useCamera(cameraId ? api.CameraSelection.byId(cameraId) : api.CameraSelection.default);
    sdk.start();
  } catch(e) { void stop().catch(()=>{}); throw new Error(reasons[e.code] || 'Could not start the camera.'); }
  return {stop,center:()=>roll.reset()};
}
