// Machinery Lab — the two visual themes and their drawing tokens.
// "ivory": Warm Ivory Monograph (editorial, textbook plates).  "brutal": Neo-Brutalist Lab Bench (bold, graphic).
export const THEMES = {
  ivory: {
    id: 'ivory', label: 'Warm Ivory', sub: 'Editorial monograph',
    ink: '#29231E', paper: '#FBF8F1', cream: '#F3EDE0', rule: '#D6CBB7', dim: '#7A6E62',
    acc: '#B45309', sel: '#9F1239', ok: '#15803D', warn: '#B45309', bad: '#9F1239',
    grid: { minor: 'rgba(41,35,30,.055)', major: 'rgba(122,98,72,.17)' },
    outline: 1.3, shadow: null, round: true,
    swatches: ['#B45309', '#2F5D86', '#15803D', '#9F1239', '#A16207', '#6D3B6B', '#0F766E', '#57534E'],
    trace: ['#B45309', '#2F5D86', '#15803D', '#9F1239'], traceDash: [7, 4], traceW: 1.5,
    pin: { fill: '#FBF8F1', ring: '#29231E', dot: '#29231E' },
    ground: { fill: '#F3EDE0', hatch: '#7A6E62' },
    vel: '#15803D', acc2: '#6D3B6B', force: '#9F1239', motor: '#B45309',
    font: '600 12px "Source Serif 4", Georgia, serif', italic: 'italic 13px "Source Serif 4", Georgia, serif',
    centerline: true, fillAlpha: 1, plateTint: 0.38,
  },
  brutal: {
    id: 'brutal', label: 'Neo-Brutalist', sub: 'Bold lab bench',
    ink: '#111111', paper: '#FFFDF5', cream: '#F1EEE2', rule: '#111111', dim: '#55524A',
    acc: '#C8FF00', sel: '#2563EB', ok: '#00B85C', warn: '#FFD600', bad: '#FF3B3B',
    grid: { minor: 'rgba(17,17,17,.07)', major: 'rgba(17,17,17,.17)' },
    outline: 2.6, shadow: [4, 4], round: false,
    swatches: ['#FFD600', '#2563EB', '#FF3B3B', '#C8FF00', '#00B85C', '#A855F7', '#FF8A00', '#22D3EE'],
    trace: ['#2563EB', '#FF3B3B', '#00B85C', '#A855F7'], traceDash: [8, 5], traceW: 2.4,
    pin: { fill: '#FFFDF5', ring: '#111111', dot: '#FF3B3B' },
    ground: { fill: '#FFFDF5', hatch: '#111111' },
    vel: '#00B85C', acc2: '#A855F7', force: '#FF3B3B', motor: '#2563EB',
    font: '700 12px Archivo, "Franklin Gothic Medium", Arial, sans-serif', italic: '700 12px Archivo, Arial, sans-serif',
    centerline: false, fillAlpha: 1, plateTint: 1,
  },
};
export const THEME_IDS = ['ivory', 'brutal'];

function hexRgb(c) {
  if (typeof c === 'number') c = '#' + c.toString(16).padStart(6, '0');
  const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function hue([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 1e-6) return { h: 0, s: 0 };
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60; if (h < 0) h += 360;
  return { h, s: d / (1 - Math.abs(mx + mn - 1) || 1) };
}
const cache = new Map();
// A link colour picked by the user, re-voiced in the theme's palette (nearest hue), so intent survives restyling.
export function themeColor(c, th, fallbackIndex = 0) {
  const key = th.id + '|' + c + '|' + fallbackIndex;
  if (cache.has(key)) return cache.get(key);
  const rgb = hexRgb(c);
  let out = th.swatches[fallbackIndex % th.swatches.length];
  if (rgb) {
    const { h, s } = hue(rgb);
    if (s < 0.12) out = th.id === 'brutal' ? '#D9D4C5' : '#CDBFA6';
    else {
      let best = Infinity;
      for (const sw of th.swatches) {
        const q = hue(hexRgb(sw));
        if (q.s < 0.12) continue;
        const d = Math.min(Math.abs(q.h - h), 360 - Math.abs(q.h - h));
        if (d < best) { best = d; out = sw; }
      }
    }
  }
  cache.set(key, out);
  return out;
}
export function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  if (!A || !B) return a;
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
export function luminance(c) { const v = hexRgb(c); return v ? (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]) / 255 : 0.5; }
