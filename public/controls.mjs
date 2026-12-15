// No timer can "finish" a gesture. A fresh, centered sample must commit it.
export class PageTurn {
  constructor() { this.clear(); }
  clear() {
    this.state = 'rest'; this.side = 0; this.since = null;
    this.last = null; this.amount = 0;
  }
  sample(angle, t, threshold = 10) {
    if (!Number.isFinite(angle) || !Number.isFinite(t)) { this.clear(); return 0; }
    if (this.last !== null && t <= this.last) return 0;
    if (this.last !== null && t - this.last > 380) this.clear();
    this.last = t;
    const mag = Math.abs(angle), dir = Math.sign(angle), center = mag < threshold * .43;
    if (this.state === 'rest') {
      if (!center) this.since = null;
      else if (this.since === null) this.since = t;
      else if (t - this.since >= 200) { this.state = 'ready'; this.since = t; }
    } else if (this.state === 'ready') {
      if (mag >= threshold) { this.side = dir; this.since = t; this.state = 'hold'; }
    } else if (this.state === 'hold') {
      if (dir !== this.side || mag < threshold * .8) { this.clear(); return 0; }
      this.amount = Math.min(1, (t - this.since) / 520);
      if (this.amount === 1) { this.state = 'return'; this.since = t; }
    } else if (this.state === 'return') {
      if (t - this.since > 2100 || (!center && dir !== this.side)) { this.clear(); return 0; }
      if (center) { const turn = this.side; this.clear(); return turn; }
    }
    return 0;
  }
}

export function bankInput(angle, threshold) {
  const gain = Math.max(0, Math.abs(angle) - 2) / Math.max(3,threshold-1);
  return Math.sign(angle) * Math.min(1,gain);
}

// The airspeed and glide slope are fixed. The pilot controls only bank.
// Rise and fall of the route are automatic so small gestures suffice.
export const course = [0, -1.12, 1.46, .36, -1.78, 1.65, -.86, 0];
export class Run {
  constructor() {
    this.reset();
  }
  reset() {
    this.x = 0; this.vx = 0; this.bank = 0; this.time = 0; this.hits = 0;
    this.crossings = []; this.done = false; this.flash = 0;
  }
  gateTime(i) { return 3.2 + i * 2.65; }
  update(dt, stick) {
    if (this.done || !(dt > 0) || !Number.isFinite(stick)) return;
    let left = Math.min(.125,dt);
    while (left > 1e-8) {
      const h = Math.min(left,1/120);
      left -= h;
      this.time += h;
      this.bank += (Math.min(1,Math.max(-1,stick))*.59 - this.bank) * (1-Math.exp(-8*h));
      // Bank diverts lift into a lateral acceleration; damping limits drift.
      this.vx += (9.81 * Math.tan(this.bank) - 2.45*this.vx - .22*this.x) * h;
      this.x += this.vx * h;
      if (Math.abs(this.x)>2.68) { this.x = Math.sign(this.x)*2.68; this.vx = 0; }
      const n = this.crossings.length;
      if (n < course.length && this.time >= this.gateTime(n)) {
        const hit = Math.abs(this.x - course[n]) <= .86;
        if (hit) this.hits++;
        this.crossings.push(hit);
        this.flash = hit ? 1 : -1;
      }
      this.flash *= Math.exp(-h * 2.3);
      if (this.time >= this.gateTime(course.length-1) + 1.35) { this.done = true; break; }
    }
  }
}
