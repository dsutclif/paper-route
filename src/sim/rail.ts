// A space's route: Catmull-Rom through control points, arc-length parametrised. Pure TS (runs in Node for bots).
// Offsets use a yaw-only frame (right is horizontal, up is world up), so gravity always acts on the y offset.
export type V3 = [number, number, number];
export interface Frame { p: V3; f: V3; r: V3; yaw: number; slope: number }

export class Rail {
  readonly length: number;
  private pts: Float64Array; // xyz per sample, evenly spaced in s
  private n: number;
  private ds: number;

  constructor(ctrl: number[][], ds = 0.1) {
    const P = ctrl;
    const at = (i: number) => P[Math.max(0, Math.min(P.length - 1, i))];
    const raw: V3[] = [];
    for (let i = 0; i < P.length - 1; i++) {
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      for (let k = 0; k < 40; k++) {
        const t = k / 40, t2 = t * t, t3 = t2 * t;
        const v = [0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3));
        raw.push(v as V3);
      }
    }
    raw.push([...P[P.length - 1]] as V3);
    const cum = [0];
    for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1], raw[i][2] - raw[i - 1][2]));
    this.length = cum[cum.length - 1];
    this.n = Math.ceil(this.length / ds) + 1;
    this.ds = this.length / (this.n - 1);
    this.pts = new Float64Array(this.n * 3);
    let j = 0;
    for (let i = 0; i < this.n; i++) {
      const s = i * this.ds;
      while (j < raw.length - 2 && cum[j + 1] < s) j++;
      const t = Math.min(1, (s - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]));
      for (let k = 0; k < 3; k++) this.pts[i * 3 + k] = raw[j][k] + (raw[j + 1][k] - raw[j][k]) * t;
    }
  }

  private pos(s: number, out: V3) {
    const u = s / this.ds;
    const i = Math.max(0, Math.min(this.n - 2, Math.floor(u)));
    const t = u - i; // extrapolates past both ends
    for (let k = 0; k < 3; k++) out[k] = this.pts[i * 3 + k] + (this.pts[i * 3 + 3 + k] - this.pts[i * 3 + k]) * t;
  }

  /** Frame at distance s, written into `o` (no allocation). */
  frame(s: number, o: Frame): Frame {
    this.pos(s + 0.3, tmpA); this.pos(s - 0.3, tmpB); this.pos(s, o.p);
    let x = tmpA[0] - tmpB[0], y = tmpA[1] - tmpB[1], z = tmpA[2] - tmpB[2];
    const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    o.f[0] = x; o.f[1] = y; o.f[2] = z;
    const h = Math.hypot(x, z) || 1;
    o.r[0] = -z / h; o.r[1] = 0; o.r[2] = x / h; // right of travel (three.js: forward -Z -> right +X)
    o.yaw = Math.atan2(-x, -z);
    o.slope = Math.atan2(y, h);
    return o;
  }
}
const tmpA: V3 = [0, 0, 0], tmpB: V3 = [0, 0, 0];
export const newFrame = (): Frame => ({ p: [0, 0, 0], f: [0, 0, -1], r: [1, 0, 0], yaw: 0, slope: 0 });
