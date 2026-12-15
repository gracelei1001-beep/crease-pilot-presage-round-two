# Crease Pilot

Fold a paper plane without putting it down to change pages. Then fly its digital twin through eight rings. A small head tilt turns exactly one page after you return to center. In flight, the same gesture banks the plane.

![A striped glider in the Crease Pilot workbench](docs/first-fold.png)

## Try the paper guide

Use Node.js 22.14+ or 24 and a current Chromium browser.

```sh
npm run demo
```

This opens an offline-capable loopback preview with no install, developer account or camera. If a browser does not appear, open the printed local address. Stop the server with Ctrl+C. There is no simulated camera in this build.

* Start with a portrait sheet of A4 or US Letter. The orange stripes track the original outer edges.
* Use the arrow keys, the step buttons or the six illustrated cards. Pause, scrub and replay a crease. Reduce motion shows the finished fold first.
* Choose Fly. Hold the left or right arrow to steer, then release early. The aircraft takes a moment to level out. Use the touch buttons on a small screen.

## Try SmartSpectra with a camera

The camera is optional. For adults 18+ only. Be alone in view. Use your own trusted computer, a supported native platform, an internet connection and your own [Presage developer key](https://physiology.presagetech.com/). Check the free allowance and billing settings before starting. The app cannot verify your plan. No payment method or upgrade is required by the app. Use the manual preview if eligibility or available credits are unclear.

```sh
npm ci --ignore-scripts
npm run smoke
npm test
npm run launch
```

The smoke check loads the pinned SDK and verifies the local page. The tests use synthetic geometry, the real SDK protobuf decoder, and an inert camera adapter. They never open a camera or spend credits. The app itself has no login. The judge can supply a personal key once in **Hands-free** or provide it using a private `SMARTSPECTRA_API_KEY` environment variable. Never commit or share a key. No .env file is read.

1. Open **Hands-free** and read the privacy notice. The default camera usually works. If needed, list cameras and select a visible-light device. Confirm the three conditions to start. A desktop camera permission prompt may appear for Node.
2. Look at the screen in a comfortable pose for just over one second. A meter shows the relative angle in degrees. If it stays on alignment, improve the lighting or choose another camera.
3. Tilt right, hold for a little over half a second and return to center. Watch the first fold animate. A left tilt and return goes back. Try **Adjust** to reduce the threshold or reverse a mirrored camera, or **Recenter** to change neutral. If movement is uncomfortable use the buttons.
4. Jump to the last fold, use the same gesture to take off, and bank left or right by tilting. A tracking gap pauses the aircraft until a fresh centered reading. Stop capture with **Stop camera**, Escape or by hiding the tab. Each session ends in at most three minutes.
5. Optional **Record stage** captures at most 75 seconds of the paper, controls, tracking state and tilt meter. Choose **Stop clip** to save locally. The clip can reveal movement. Review it before sharing. It has no microphone, webcam image, desktop capture, key or form. A keyboard-only clip is labelled as such.

![Steering the paper plane in a flight over Lake Fold](docs/flight.png)

## How the signal changes the experience

* [Camera adapter](lib/sensor.mjs) requests only `MetricType.FACE_LANDMARKS` with SmartSpectra 3.5.0. It decodes point lists, rejects old packets, resets calibration on validation errors and ends the session if multiple faces are reported.
* [Neutral pose](lib/roll.mjs) subtracts the centroid and normalizes the point cloud. The angle of the sum of matched 2D dot and cross products gives roll relative to a learned neutral. It needs no hard-coded eye indices. Shape changes and outsized angles cause a reset. This is an interaction input, with no identity or medical inference.
* [Gesture controller](public/controls.mjs) arms only after a centered interval. Crossing the threshold starts a 520 ms dwell. Returning to center commits the turn. Timeouts, tracking gaps and direction reversals cancel it. Looking down to pinch a crease should not keep advancing the guide.
* [Paper geometry](public/paper.mjs) divides a single rectangle along each crease, then rotates the faces around those lines. The animation and flight share the same mesh. The course uses a damped bank model and fixed forward motion.
* [Loopback service](server.mjs) binds 127.0.0.1 on a random port. Only the approved local page can start a camera via the UI. Origin and media-type checks, a short-lived child process, a session deadline and a fixed public file list keep the surface small. Do not expose the server to the network. It does not protect against other software running as you.

## Consent, storage and network

Read the [app terms and privacy notice](public/terms.html). The app runs locally without its own cloud service. It stores no face imagery, raw landmarks, angle history, key or score. A session child keeps the calibration in memory. It sends only status, relative angle and timing to the local interface. Ending the session discards active readings and terminates the worker. The separate local clip export persists until the owner deletes it and any copies.

The SDK processes camera frames and facial points locally under the [SDK privacy policy](https://presagetech.com/legal/privacy-policy). Authentication, model delivery, device information and usage accounting involve Presage. Optional [technical telemetry](https://presagetech.com/docs/smartspectra-sdk/telemetry-and-privacy) is explicitly disabled. Presage describes automatic measurement and prompt transfers for Insights via Anthropic and retention of requests and responses. The app supplies no prompts and requests only facial landmarks. It makes no independent Insights, vital sign, medical or generative AI calls. Do not assume offline operation in camera mode.

## Attribution and limits

The [official SDK](https://presagetech.com/docs/smartspectra-sdk/nodejs) is installed from npm under its own terms. No native SDK binaries or model files are committed here. [Space Grotesk](public/grotesk-license.txt) and [IBM Plex Mono](public/plex-license.txt) are included under their respective SIL Open Font Licenses. The virtual plane follows a simplified course model. It does not predict how a sheet will fly. Tilt estimates can vary with camera angle, lighting and posture. Use keyboard or touch whenever needed.
