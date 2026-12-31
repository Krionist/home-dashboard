// geometry and colours of the background landscape; seeded, so it is identical on every load
import { Daytime, Scene, Season } from './scene';

export function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}
const f = (n: number) => +n.toFixed(1);

// ---------- colour ----------
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => '#' + c.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
export const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const lit = (c: string, light: number[]) => hex(rgb(c).map((v, i) => v * light[i]));

// leaves: crown ramp, shadow → sunlit; ground: meadow shadow → light
interface SeasonLook { leaves: string[]; fall: string[]; falling: number; mountain: string; forest: [string, string, string]; ground: [string, string, string] }
const SEASON: Record<Season, SeasonLook> = {
  spring: { leaves: ['#7d4a5c', '#b8708c', '#d892ac', '#ecb2c6', '#f8d3df', '#fff1f5'], fall: ['#f7c6d9', '#ffe3ec'], falling: 18,
    mountain: '#66788a', forest: ['#48693f', '#3a5c36', '#2c4a2b'], ground: ['#27451d', '#47702c', '#86ac4a'] },
  summer: { leaves: ['#14290f', '#234218', '#365f21', '#4f7d2c', '#74a03c', '#a3c258'], fall: ['#5f8c33', '#8fae48'], falling: 3,
    mountain: '#61758a', forest: ['#3d5f3f', '#2f5033', '#223f28'], ground: ['#24401a', '#486b28', '#8f9f48'] },
  autumn: { leaves: ['#4a1a10', '#7d2a14', '#ab4218', '#cf6320', '#e88d30', '#f7c057'], fall: ['#c8501c', '#e08a2c', '#a83318'], falling: 26,
    mountain: '#6a7280', forest: ['#8a6234', '#6b5230', '#3c4a2c'], ground: ['#3d3016', '#6f5b28', '#ab9048'] },
  winter: { leaves: [], fall: [], falling: 0,
    mountain: '#dbe5ee', forest: ['#8496a4', '#667a88', '#4b5f6c'], ground: ['#b4c4d4', '#d8e2ec', '#f6f9fc'] },
};

// sky top → horizon, overcast grey, light on the land, cloud tint, dim overlay (top, bottom)
const TIME: Record<Daytime, { sky: [string, string, string]; grey: string; light: number[]; cloud: string; dim: [number, number] }> = {
  day: { sky: ['#1f5288', '#5f94bf', '#c6d8de'], grey: '#87919a', light: [1, .98, .92], cloud: '#ffffff', dim: [.2, .4] },
  dusk: { sky: ['#222b56', '#85506c', '#f29a5c'], grey: '#5b5059', light: [.72, .5, .46], cloud: '#f0a088', dim: [.22, .42] },
  night: { sky: ['#050916', '#0f1b36', '#2a3d60'], grey: '#1a212e', light: [.27, .34, .5], cloud: '#5a6884', dim: [.05, .22] },
};

export function palette(s: Scene) {
  const t = TIME[s.time], look = SEASON[s.season], c = s.clouds;
  const sky = t.sky.map(x => mix(x, t.grey, c * .8));
  const light = t.light.map(v => v * (1 - c * .2));
  const haze = sky[2], thick = s.fog ? .35 : 0;
  // farther land takes on more of the horizon colour
  const land = (x: string, depth: number) => mix(lit(x, light), haze, Math.min(.95, depth + thick));
  return {
    sky, haze, dim: t.dim, falling: look.falling,
    cloud: mix(t.cloud, t.grey, c * c * .7), lift: rgb(mix(sky[1], t.cloud, .35)).map(v => (v / 255) * .38), // ambient light in the cloud shadows
    mountains: [land(look.mountain, .62), land(look.mountain, .4)],
    // per hill, then the same three a shade lighter for every other row of firs
    forest: [0, .12].flatMap(up => look.forest.map((x, i) => land(mix(x, '#c8d0a8', up), .36 - i * .13))),
    ground: look.ground.map(x => land(x, .03)),
    leaves: look.leaves.map(x => land(x, 0)),
    fall: look.fall.map(x => land(x, 0)),
    bark: land('#6b5646', 0), snow: land('#eef3f8', 0),
  };
}

// ---------- terrain ----------
const N = 256, X = (i: number) => (i * 1700) / N - 50;
// midpoint displacement: rough < .5 gives soft hills, > .5 crags
function ridge(seed: number, y: number, amp: number, rough: number) {
  const r = rng(seed), h: number[] = new Array(N + 1).fill(0);
  for (let step = N, a = amp; step > 1; step /= 2, a *= rough)
    for (let i = step / 2; i < N; i += step) h[i] = (h[i - step / 2] + h[i + step / 2]) / 2 + (r() - .5) * a;
  return h.map(v => y + v);
}
const area = (h: number[]) => `M-50 1000L${h.map((y, i) => `${f(X(i))} ${f(y)}`).join('L')}L1650 1000Z`;

// a row of firs standing on a ridge
function firs(seed: number, h: number[], count: number, size: number) {
  const r = rng(seed);
  let d = '';
  for (let k = 0; k < count; k++) {
    const i = Math.floor(r() * N), x = X(i) + r() * 6, y = h[i] + r() * size * .4 + 3, H = size * (.5 + r() * .7), w = H * (.17 + r() * .07);
    let left = '', right = '';
    for (let j = 1; j <= 4; j++) {
      const ty = y - H + (H * j) / 4, tw = (w * j) / 4;
      right += `L${f(x + tw * (.85 + r() * .4))} ${f(ty)}L${f(x + tw * .5)} ${f(ty - H * .03)}`;
      left = `L${f(x - tw * .5)} ${f(ty - H * .03)}L${f(x - tw * (.85 + r() * .4))} ${f(ty)}` + left;
    }
    d += `M${f(x)} ${f(y - H)}${right}${left}Z`;
  }
  return d;
}

// the near hill the tree stands on
export const ground = (x: number) => 800 - 75 * Math.exp(-(((x - 480) / 430) ** 2)) + 16 * Math.sin(x / 210) + 5 * Math.sin(x / 47);

export function terrain() {
  const m1 = ridge(8, 500, 400, .52), m2 = ridge(23, 580, 240, .5);
  const hills = [ridge(31, 625, 190, .45), ridge(47, 690, 160, .45), ridge(59, 755, 110, .45)];
  return {
    mountains: [area(m1), area(m2)],
    forest: hills.map((h, i) => [0, 1, 2, 3].map(k => {
      const size = 22 + i * 13, row = h.map(y => y + k * size * .8);
      return area(row) + firs(70 + i * 4 + k, row, Math.round(6500 / size), size);
    })),
    meadow: area(Array.from({ length: N + 1 }, (_, i) => ground(X(i)))),
  };
}

// grass blades in three shades, taller towards the viewer
export function grass() {
  const r = rng(83), out = ['', '', ''];
  for (let k = 0; k < 3600; k++) {
    const x = r() * 1700 - 50, depth = r() ** 1.5, y = ground(x) + depth * 230, h = (7 + depth * 30) * (.6 + r() * .8), lean = (r() - .4) * h * .7;
    out[Math.floor(r() * 3)] += `M${f(x)} ${f(y)}q${f(lean * .2)} ${f(-h * .6)} ${f(lean)} ${f(-h)}`;
  }
  return out;
}

// small spots on the meadow: spring flowers, fallen autumn leaves (thickest under the crown)
export function litter() {
  const r = rng(97);
  return Array.from({ length: 260 }, () => {
    const x = r() < .65 ? 465 + (r() + r() - 1) * 420 : r() * 1600, d = r();
    return { x: f(x), y: f(ground(x) + 6 + d * 190), s: f(1.6 + d * 2.6), k: Math.floor(r() * 6) };
  });
}

// ---------- tree ----------
export const TRUNK = { x: 465, y: ground(465) + 10 };

// recursive branching: tapered limbs, and leaves around the thin ends sorted into shadow → sunlit slots
export function tree() {
  const r = rng(379), leaves = ['', '', '', '', '', ''], ends: [number, number][] = [];
  let limbs = '', snow = '';
  const grow = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    const b = a + (r() - .5) * .45, w2 = depth ? w * .7 : .3;
    const mx = x + Math.cos(a) * len * .5, my = y + Math.sin(a) * len * .5, ex = mx + Math.cos(b) * len * .5, ey = my + Math.sin(b) * len * .5;
    const nx = -Math.sin(a), ny = Math.cos(a), wm = ((w + w2) / 2) * (depth === 8 ? .92 : 1), foot = depth === 8 ? 1.9 : 1; // the trunk flares at the root
    limbs += `M${f(x + nx * w * foot)} ${f(y + ny * w * foot)}Q${f(mx + nx * wm * .9)} ${f(my + ny * wm * .9)} ${f(ex + nx * w2)} ${f(ey + ny * w2)}L${f(ex - nx * w2)} ${f(ey - ny * w2)}Q${f(mx - nx * wm * .9)} ${f(my - ny * wm * .9)} ${f(x - nx * w * foot)} ${f(y - ny * w * foot)}Z`;
    if (Math.abs(Math.cos(a)) > .35 && w > .7 && w < 9) snow += `M${f(x)} ${f(y - w * .8)}Q${f(mx)} ${f(my - wm * .8)} ${f(ex)} ${f(ey - w2 * .8)}`;
    if (depth <= 3) ends.push([ex, ey]);
    if (!depth) return;
    const n = depth === 8 ? 4 : r() < .3 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const spread = depth === 8 ? 1.9 : 1.05;
      let c = b + (i / (n - 1) - .5) * spread + (r() - .5) * .35;
      c += Math.sin(-Math.PI / 2 - c) * .16; // reach for the light
      grow(ex, ey, c, len * (depth === 8 ? .6 : .79) * (.85 + r() * .3), w2 * (n === 3 ? .8 : .9), depth - 1);
    }
  };
  grow(TRUNK.x, TRUNK.y, -Math.PI / 2 - .03, 150, 19, 8);

  const xs = ends.map(e => e[0]), ys = ends.map(e => e[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0, H = Math.max(...ys) - y0;
  const per = 9500 / ends.length;
  for (const [ex, ey] of ends)
    for (let n = Math.floor(per + r()); n > 0; n--) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 24, x = ex + Math.cos(a) * d, y = ey + Math.sin(a) * d * .8;
      // light comes from the upper right: across the crown, within each clump, plus scatter
      const v = .3 * ((x - x0) / W) + .4 * (1 - (y - y0) / H) + .22 * (.5 + (Math.cos(a) - Math.sin(a) * 1.4) * d / 60) + (r() - .5) * .45;
      const k = Math.min(5, Math.max(0, Math.floor(v * 6.6))), s = [9, 6, 4.2, 3.6, 3.3, 3][k] + r() * 3, // big dark leaves read as depth inside the crown
        t = r() * Math.PI * 2;
      const lx = Math.cos(t) * s * 1.5, ly = Math.sin(t) * s * 1.5, qx = -Math.sin(t) * s * .6, qy = Math.cos(t) * s * .6;
      leaves[k] += `M${f(x)} ${f(y)}q${f(lx / 2 + qx)} ${f(ly / 2 + qy)} ${f(lx)} ${f(ly)}q${f(-lx / 2 - qx)} ${f(-ly / 2 - qy)} ${f(-lx)} ${f(-ly)}`;
    }
  return { limbs, snow, leaves, ends };
}

// grass in front of the trunk base
export function tuft() {
  const r = rng(101);
  return Array.from({ length: 70 }, () => `M${f(TRUNK.x - 60 + r() * 120)} ${f(TRUNK.y + 2 + r() * 9)}q${f(r() * 4 - 2)} ${f(-6 - r() * 8)} ${f(r() * 14 - 6)} ${f(-10 - r() * 14)}`).join('');
}

// ---------- air ----------
// falling leaves / petals: start x, sideways drift, spin, size, timing, colour slot
export function falling() {
  const r = rng(29);
  return Array.from({ length: 32 }, () => ({
    x: Math.round(250 + r() * 1350), dx: Math.round(-160 + r() * 420), rot: Math.round(240 + r() * 600) * (r() < .5 ? -1 : 1),
    s: +(.7 + r() * .9).toFixed(2), dur: +(14 + r() * 16).toFixed(1), delay: -+(r() * 30).toFixed(1), k: Math.floor(r() * 6),
  }));
}

// one tile of rain or snow, repeated by an SVG pattern
export function tile(seed: number, n: number, size: number) {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({ x: f(10 + r() * (size - 20)), y: f(10 + r() * (size - 70)), s: +(.5 + r()).toFixed(2) }));
}

export function stars() {
  const r = rng(67);
  return Array.from({ length: 220 }, (_, i) => ({ x: f(r() * 1600), y: f(r() ** 1.4 * 560), s: f(.4 + r() ** 4 * 1.5), o: +(.3 + r() * .6).toFixed(2), twinkle: i < 24, delay: -f(r() * 5) }));
}
