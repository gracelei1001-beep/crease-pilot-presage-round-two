// Only the local SDK worker sees point coordinates. Translation and scale drop
// out of this fit. No anatomical indices or particular mesh length are assumed.
const DEG = 180 / Math.PI;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function unitShape(points) {
  if (!Array.isArray(points) || points.length < 6 || points.length > 5000) return null;
  let x = 0, y = 0;
  for (const p of points) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    x += p.x; y += p.y;
  }
  x /= points.length; y /= points.length;
  const q = new Float64Array(points.length * 2);
  let power = 0;
  for (let i = 0; i < points.length; ++i) {
    const a = q[2*i] = points[i].x - x;
    const b = q[2*i+1] = points[i].y - y;
    power += a*a + b*b;
  }
  if (!Number.isFinite(power) || power < 1e-10) return null;
  const size = Math.sqrt(power);
  for (let i = 0; i < q.length; i++) q[i] /= size;
  return q;
}
export function relativeTurn(ref, pose) {
  if (!ref || !pose || ref.length !== pose.length) return null;
  let dot = 0, cross = 0;
  for (let i = 0; i < ref.length; i += 2) {
    dot += ref[i]*pose[i] + ref[i+1]*pose[i+1];
    cross += ref[i]*pose[i+1] - ref[i+1]*pose[i];
  }
  return { degrees: Math.atan2(cross, dot) * DEG, match: Math.hypot(dot, cross) };
}

// A neutral pose is learned from steady frames, never from a single frame.
export class NeutralRoll {
  constructor() { this.reset(); }
  reset() {
    if (this.base) this.base.fill(0);
    this.base = null; this.count = 0; this.since = null;
    this.last = null; this.smoothed = 0; this.ready = false;
  }
  read(sample, now) {
    if (!Number.isFinite(now) || (this.last !== null && now <= this.last)) return null;
    if (sample?.reset || (this.last !== null && now - this.last > 700)) this.reset();
    if (!sample || sample.stable === false || sample.reset) {
      this.reset();
      return {state:'align'};
    }
    const p = unitShape(sample.value);
    if (!p) { this.reset(); return {state:'align'}; }
    const dt = this.last === null ? 0 : now - this.last;
    this.last = now;
    const d = relativeTurn(this.base, p);
    // Large shape changes include turning away, looking down and tracking resets.
    if (this.ready && (!d || d.match < .958 || Math.abs(d.degrees) > 40)) {
      this.reset(); return {state:'align'};
    }
    if (!this.ready) {
      if (!d || Math.abs(d.degrees) > 3 || d.match < .988) {
        this.reset(); this.since = now; this.last = now;
        this.base = p; this.count = 1;
        return {state:'center',progress:0};
      }
      ++this.count;
      for (let i = 0; i < p.length; i++) this.base[i] += (p[i] - this.base[i]) / this.count;
      const progress = Math.min(1, this.count / 8, (now-this.since)/1050);
      if (progress < 1) return {state:'center',progress};
      this.ready = true;
      return {state:'tracking', angle:0};
    }
    const a = clamp(1 - Math.exp(-Math.min(dt, 200)/78), .02, 1);
    this.smoothed += a * (-d.degrees - this.smoothed);
    return {state:'tracking',angle:Math.round(this.smoothed * 10)/10};
  }
}
