// Machinery Lab — themed 2D drawing of a planar mechanism on a canvas.
// One renderer serves the viewport, the library thumbnails and the video export, so all three always agree.
import { themeColor, mix } from './theme.js';

const TAU = Math.PI * 2;

export function convexHull(pts) {
  const p = pts.map((q) => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  hi.pop(); lo.pop();
  return lo.concat(hi);
}
// Outline of a convex hull grown by r, with round corners: bars become stadiums, plates rounded polygons.
export function hullPath(g, pts, r) {
  let h = convexHull(pts);
  if (!h.length) return;
  if (h.length === 1) { g.moveTo(h[0][0] + r, h[0][1]); g.arc(h[0][0], h[0][1], r, 0, TAU); return; }
  let area = 0;
  for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; area += a[0] * b[1] - b[0] * a[1]; }
  if (area < 0) h = h.reverse();
  const n = h.length, nrm = [];
  for (let i = 0; i < n; i++) {
    const a = h[i], b = h[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    nrm.push(Math.atan2(-(b[0] - a[0]) / L, (b[1] - a[1]) / L));
  }
  for (let i = 0; i < n; i++) {
    const a0 = nrm[(i - 1 + n) % n], a1 = nrm[i];
    g.arc(h[i][0], h[i][1], r, a0, a1, false);
  }
  g.closePath();
}

// Involute spur-gear outline: tooth centred on angle 0, pitch radius r, N teeth, pressure angle pa.
const inv = (a) => Math.tan(a) - a;
export function toothOutline(r, N, internal = false, pa = (20 * Math.PI) / 180, steps = 5) {
  const m = (2 * r) / N, rb = r * Math.cos(pa), p = TAU / N;
  const ra = internal ? r - m : r + m, rf = internal ? r + 1.25 * m : r - 1.25 * m;
  const half = (rho) => { const rr = Math.max(rho, rb), a = Math.acos(Math.min(1, rb / rr)); return internal ? Math.PI / (2 * N) - inv(pa) + inv(a) : Math.PI / (2 * N) + inv(pa) - inv(a); };
  const pts = [];
  for (let k = 0; k < N; k++) {
    const c = k * p, flank = [];
    for (let q = 0; q <= steps; q++) { const rho = internal ? ra + ((rf - ra) * q) / steps : rf + ((ra - rf) * q) / steps; flank.push([rho, Math.min(half(rho), p * 0.48)]); }
    const lead = internal ? flank.slice().reverse() : flank;
    for (const [rho, h] of lead) pts.push([rho * Math.cos(c - h), rho * Math.sin(c - h)]);
    const tipH = lead[lead.length - 1][1], tipR = lead[lead.length - 1][0];
    for (let q = 1; q < 3; q++) { const a = c - tipH + (2 * tipH * q) / 3; pts.push([tipR * Math.cos(a), tipR * Math.sin(a)]); }
    for (const [rho, h] of lead.slice().reverse()) pts.push([rho * Math.cos(c + h), rho * Math.sin(c + h)]);
  }
  return { pts, m, ra, rf, rb };
}

// Gear bodies (one per link and axis), radii from the centre distance and tooth counts, phases chosen so teeth mesh.
const bodyCache = new WeakMap();
export function gearBodies(model) {
  if (bodyCache.has(model)) return bodyCache.get(model);
  const P2 = (id) => { const q = model.points.find((pp) => pp.id === id); return q ? [q.x, q.y] : null; };
  const bodies = new Map();
  const bodyOf = (link, axis, N, r, internal, belt, pa) => {
    const key = (link || 'ground') + '@' + axis;
    if (!bodies.has(key)) bodies.set(key, { key, link, axis, c: P2(axis), N, r, internal, belt, pa, theta: null });
    return bodies.get(key);
  };
  const pairs = [];
  for (const gr of model.gears || []) {
    const A = P2(gr.axisA), B = P2(gr.axisB);
    if (!A || !B) continue;
    const Cd = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1e-3, NA = +gr.NA || 20, NB = +gr.NB || 20;
    const pa = ((+gr.pa || 20) * Math.PI) / 180;
    let rA, rB;
    if (gr.kind === 'external') { rA = (Cd * NA) / (NA + NB); rB = (Cd * NB) / (NA + NB); }
    else if (gr.kind === 'internal') { rA = (Cd * NA) / Math.max(1, NB - NA); rB = (Cd * NB) / Math.max(1, NB - NA); }
    else { rA = gr.module ? (gr.module * NA) / 2000 : Cd * 0.2; rB = (rA * NB) / NA; }
    const ga = bodyOf(gr.linkA, gr.axisA, NA, rA, false, gr.kind === 'belt', pa);
    const gb = bodyOf(gr.linkB, gr.axisB, NB, rB, gr.kind === 'internal', gr.kind === 'belt', pa);
    pairs.push({ ga, gb, kind: gr.kind });
  }
  const wrap = (x, N) => { const p = TAU / N; return x - p * Math.round(x / p); };
  for (let pass = 0; pass < 4; pass++) for (const { ga, gb, kind } of pairs) {
    if (ga.theta === null && gb.theta === null) ga.theta = Math.atan2(gb.c[1] - ga.c[1], gb.c[0] - ga.c[0]);
    if (kind === 'belt') { if (ga.theta === null) ga.theta = 0; if (gb.theta === null) gb.theta = 0; continue; }
    if (kind === 'external') {
      const phi = Math.atan2(gb.c[1] - ga.c[1], gb.c[0] - ga.c[0]);
      if (gb.theta === null && ga.theta !== null) { const d = wrap(ga.theta - phi, ga.N); gb.theta = phi + Math.PI + Math.PI / gb.N - (d * ga.N) / gb.N; }
      else if (ga.theta === null && gb.theta !== null) { const d = wrap(gb.theta - phi - Math.PI, gb.N); ga.theta = phi + Math.PI / ga.N - (d * gb.N) / ga.N; }
    } else {
      const psi = Math.atan2(ga.c[1] - gb.c[1], ga.c[0] - gb.c[0]);
      if (gb.theta === null && ga.theta !== null) { const d = wrap(ga.theta - psi, ga.N); gb.theta = psi + Math.PI / gb.N + (d * ga.N) / gb.N; }
      else if (ga.theta === null && gb.theta !== null) { const d = wrap(gb.theta - psi - Math.PI / gb.N, gb.N); ga.theta = psi + (d * gb.N) / ga.N; }
    }
  }
  const out = [...bodies.values()].map((b) => ({ ...b, theta: b.theta || 0, outline: b.belt ? null : toothOutline(b.r, b.N, b.internal, b.pa) }));
  bodyCache.set(model, out);
  return out;
}

function hatch(g, x, y, w, h, step, color, lw = 1) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.strokeStyle = color; g.lineWidth = lw;
  g.beginPath();
  for (let s = -h; s < w + h; s += step) { g.moveTo(x + s, y + h); g.lineTo(x + s + h, y); }
  g.stroke();
  g.restore();
}
function arrowHead(g, x, y, ux, uy, hl, hw) {
  g.beginPath(); g.moveTo(x, y); g.lineTo(x - ux * hl - uy * hw, y - uy * hl + ux * hw); g.lineTo(x - ux * hl + uy * hw, y - uy * hl - ux * hw); g.closePath();
}

// sc: { model, pos(id)→[x,y] m, traces, vectors, marks, ghost, sel, hover, hiddenLinks }
// cam: { X(x), Y(y), z }   th: theme   o: { grid, W, H, gridStep(m), k (line scale), transparent }
export function drawScene(g, sc, cam, th, o = {}) {
  const k = o.k || 1, W = o.W, H = o.H;
  const { X, Y, z } = cam;
  const m = sc.model;
  const sh = th.shadow ? [th.shadow[0] * k, th.shadow[1] * k] : null;
  const ink = th.ink, lw = th.outline * k;
  if (o.grid && W && H) {
    let step = o.gridStep;
    while (step * z < 8) step *= 5;
    const x0 = X.inv(0), x1 = X.inv(W), y0 = Y.inv(H), y1 = Y.inv(0);
    for (const major of [false, true]) {
      g.strokeStyle = major ? th.grid.major : th.grid.minor; g.lineWidth = 1;
      g.beginPath();
      const st = major ? step * 5 : step;
      for (let v = Math.floor(x0 / st) * st; v <= x1; v += st) { const s = Math.round(X(v)) + 0.5; g.moveTo(s, 0); g.lineTo(s, H); }
      for (let v = Math.floor(y0 / st) * st; v <= y1; v += st) { const s = Math.round(Y(v)) + 0.5; g.moveTo(0, s); g.lineTo(W, s); }
      g.stroke();
    }
  }
  if (!m) return;
  const at = (id) => { const p = sc.pos(id); return p ? [X(p[0]), Y(p[1])] : null; };
  const fixed = new Set(m.points.filter((p) => p.fixed).map((p) => p.id));
  const isSel = (type, id) => sc.sel && sc.sel.type === type && sc.sel.id === id;
  const isHov = (type, id) => sc.hover && sc.hover.type === type && sc.hover.id === id;
  const minW = (th.id === 'brutal' ? 12 : 9) * k;
  const linkW = (l) => Math.max(minW, Math.min(90 * k, (l.width || 0.01) * z));
  const halo = (stroke) => { g.save(); g.lineWidth = lw + 7 * k; g.strokeStyle = th.id === 'brutal' ? 'rgba(37,99,235,.45)' : 'rgba(159,18,57,.35)'; stroke(); g.restore(); };
  const bodies = gearBodies(m);
  const gearAxis = new Set(bodies.map((b) => b.axis));
  const linkAng = (l) => {
    const a = sc.pos(l.points[0]), b = sc.pos(l.points[1]);
    const a0 = m.points.find((p) => p.id === l.points[0]), b0 = m.points.find((p) => p.id === l.points[1]);
    if (!a || !b || !a0 || !b0) return 0;
    return Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(b0.y - a0.y, b0.x - a0.x);
  };
  const colorOf = (l, i) => themeColor(l.color, th, i);

  // ---- slider guides (behind everything that moves)
  for (const s of m.sliders || []) {
    const a = at(s.a), b = at(s.b);
    if (!a || !b) continue;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    const hw = 11 * k;
    if (fixed.has(s.a) && fixed.has(s.b)) {
      const ext = 26 * k;
      g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(uy, ux));
      for (const sgn of [-1, 1]) {
        const y = sgn * hw;
        hatch(g, -ext, sgn > 0 ? y : y - 7 * k, L + 2 * ext, 7 * k, 6 * k, th.ground.hatch, 0.9 * k);
        g.strokeStyle = ink; g.lineWidth = lw * 0.8; g.beginPath(); g.moveTo(-ext, y); g.lineTo(L + ext, y); g.stroke();
      }
      if (th.centerline) { g.setLineDash([10 * k, 3 * k, 2 * k, 3 * k]); g.strokeStyle = mix(ink, th.paper, 0.45); g.lineWidth = 0.8 * k; g.beginPath(); g.moveTo(-ext, 0); g.lineTo(L + ext, 0); g.stroke(); g.setLineDash([]); }
      g.restore();
    }
  }
  // ---- gears (behind the links that carry them)
  for (const gb of bodies) {
    const c = at(gb.axis);
    if (!c) continue;
    const lk = m.links.find((l) => l.id === gb.link);
    const ang = (lk ? linkAng(lk) : 0) + gb.theta;
    const col = lk ? colorOf(lk, m.links.indexOf(lk)) : th.swatches[1];
    const fill = th.id === 'brutal' ? col : mix(col, th.paper, 0.55);
    const R = gb.r * z;
    g.save(); g.translate(c[0], c[1]); g.rotate(-ang);
    const pathOf = () => {
      g.beginPath();
      if (gb.belt) { g.arc(0, 0, R, 0, TAU); return; }
      if (gb.internal) {
        const outer = (gb.outline.rf + gb.outline.m * 1.6) * z;
        g.arc(0, 0, outer, 0, TAU);
        const pts = gb.outline.pts.slice().reverse();
        pts.forEach((p, i) => (i ? g.lineTo(p[0] * z, -p[1] * z) : g.moveTo(p[0] * z, -p[1] * z)));
        g.closePath();
        return;
      }
      gb.outline.pts.forEach((p, i) => (i ? g.lineTo(p[0] * z, -p[1] * z) : g.moveTo(p[0] * z, -p[1] * z)));
      g.closePath();
      if (R > 30 * k) { // bore and lightening holes
        const hr = R * 0.17;
        for (let q = 0; q < 4; q++) { const a = (q * Math.PI) / 2 + Math.PI / 4, cx = 0.55 * R * Math.cos(a), cy = 0.55 * R * Math.sin(a); g.moveTo(cx + hr, cy); g.arc(cx, cy, hr, 0, TAU, true); }
      }
    };
    if (sh) { g.save(); g.translate(sh[0], sh[1]); pathOf(); g.fillStyle = ink; g.fill('evenodd'); g.restore(); }
    pathOf();
    g.fillStyle = fill; g.fill('evenodd');
    if (isSel('gear', (m.gears.find((q) => q.axisA === gb.axis || q.axisB === gb.axis) || {}).id)) halo(() => g.stroke());
    g.strokeStyle = ink; g.lineWidth = lw * 0.8; g.lineJoin = 'round'; g.stroke();
    // pitch circle, chain-dotted as on a drawing
    if (!gb.belt && R > 14 * k) { g.setLineDash([9 * k, 3 * k, 2 * k, 3 * k]); g.strokeStyle = th.id === 'brutal' ? 'rgba(17,17,17,.55)' : mix(ink, th.paper, 0.4); g.lineWidth = 0.8 * k; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); g.setLineDash([]); }
    if (gb.belt) { g.strokeStyle = ink; g.lineWidth = lw * 0.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(R, 0); g.stroke(); }
    g.restore();
  }
  // belts: tangent lines between pulleys
  for (const gr of m.gears || []) {
    if (gr.kind !== 'belt') continue;
    const A = bodies.find((b) => b.axis === gr.axisA && b.link === gr.linkA), B = bodies.find((b) => b.axis === gr.axisB && b.link === gr.linkB);
    const ca = at(gr.axisA), cb = at(gr.axisB);
    if (!A || !B || !ca || !cb) continue;
    const ra = A.r * z, rb = B.r * z, d = Math.hypot(cb[0] - ca[0], cb[1] - ca[1]) || 1, base = Math.atan2(cb[1] - ca[1], cb[0] - ca[0]);
    const al = Math.acos(Math.max(-1, Math.min(1, (ra - rb) / d)));
    g.strokeStyle = ink; g.lineWidth = 3.2 * k;
    for (const s of [1, -1]) { const t = base + s * al; g.beginPath(); g.moveTo(ca[0] + ra * Math.cos(t), ca[1] + ra * Math.sin(t)); g.lineTo(cb[0] + rb * Math.cos(t), cb[1] + rb * Math.sin(t)); g.stroke(); }
  }
  // ---- ground symbols
  for (const p of m.points) {
    if (!p.fixed) continue;
    const s = at(p.id);
    if (!s) continue;
    if (gearAxis.has(p.id)) continue;
    const r = 9 * k, h = 17 * k;
    g.save(); g.translate(s[0], s[1]);
    const tri = () => { g.beginPath(); g.moveTo(-r * 0.55, 0); g.lineTo(-r, h); g.lineTo(r, h); g.lineTo(r * 0.55, 0); g.closePath(); };
    if (sh) { g.save(); g.translate(sh[0] * 0.6, sh[1] * 0.6); tri(); g.fillStyle = ink; g.fill(); g.restore(); }
    tri(); g.fillStyle = th.ground.fill; g.fill(); g.strokeStyle = ink; g.lineWidth = lw * 0.8; g.stroke();
    hatch(g, -r * 1.7, h, r * 3.4, 6 * k, 5 * k, th.ground.hatch, 0.9 * k);
    g.beginPath(); g.moveTo(-r * 1.7, h); g.lineTo(r * 1.7, h); g.strokeStyle = ink; g.lineWidth = lw * 0.8; g.stroke();
    g.restore();
  }
  // ---- links: plates first, then bars
  const order = m.links.map((l, i) => ({ l, i })).sort((a, b) => b.l.points.length - a.l.points.length);
  for (const { l, i } of order) {
    const pts = l.points.map(at).filter(Boolean);
    if (pts.length < 2) continue;
    if (bodies.some((b) => b.link === l.id) && l.points.length === 2) continue; // a gear body: drawn as the gear
    const r = linkW(l) / 2;
    const col = colorOf(l, i);
    const plate = pts.length > 2;
    const fill = plate ? (th.id === 'brutal' ? mix(col, th.paper, 0.35) : mix(col, th.paper, 1 - th.plateTint)) : col;
    g.globalAlpha = sc.hiddenLinks && sc.hiddenLinks.has(l.id) ? 0.25 : 1;
    if (sh) { g.save(); g.translate(sh[0], sh[1]); g.beginPath(); hullPath(g, pts, r); g.fillStyle = ink; g.fill(); g.restore(); }
    g.beginPath(); hullPath(g, pts, r);
    g.fillStyle = fill; g.fill();
    if (isSel('link', l.id) || isHov('link', l.id)) halo(() => g.stroke());
    g.strokeStyle = ink; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke();
    if (th.centerline && r > 5 * k) {
      g.setLineDash([10 * k, 3 * k, 2 * k, 3 * k]); g.strokeStyle = mix(ink, fill.startsWith('#') ? fill : th.paper, 0.35); g.lineWidth = 0.7 * k;
      g.beginPath(); pts.forEach((p, q) => (q ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (plate) g.closePath(); g.stroke(); g.setLineDash([]);
    }
    g.globalAlpha = 1;
  }
  // ---- slots on moving links
  for (const s of m.sliders || []) {
    if (fixed.has(s.a) && fixed.has(s.b)) continue;
    const a = at(s.a), b = at(s.b);
    if (!a || !b) continue;
    g.save(); g.lineCap = 'round'; g.strokeStyle = th.id === 'brutal' ? ink : mix(ink, th.paper, 0.25); g.lineWidth = 9 * k;
    g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
    g.strokeStyle = th.paper; g.lineWidth = 5 * k; g.stroke(); g.restore();
  }
  // ---- springs
  for (const sp of m.springs || []) {
    const a = at(sp.p1), b = at(sp.p2);
    if (!a || !b) continue;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, amp = 7 * k;
    g.beginPath();
    for (let q = 0; q <= 44; q++) { const f = q / 44, off = f > 0.12 && f < 0.88 ? amp * Math.sin(((f - 0.12) / 0.76) * 16 * Math.PI) : 0; const x = a[0] + ux * L * f - uy * off, y = a[1] + uy * L * f + ux * off; q ? g.lineTo(x, y) : g.moveTo(x, y); }
    if (isSel('spring', sp.id)) halo(() => g.stroke());
    g.strokeStyle = ink; g.lineWidth = Math.max(1.4, lw * 0.75); g.lineJoin = 'round'; g.stroke();
  }
  // ---- cylinders and rotary motors
  for (const mo of m.motors || []) {
    const a = at(mo.a), b = at(mo.b);
    if (!a || !b) continue;
    if (mo.kind === 'linear') {
      const pa = m.points.find((p) => p.id === mo.a), pb = m.points.find((p) => p.id === mo.b);
      const L0 = pa && pb ? Math.hypot(pb.x - pa.x, pb.y - pa.y) * z : 60 * k;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const barrel = Math.min(L0 * 0.62, L * 0.92), bw = 16 * k, rw = 6 * k;
      g.save(); g.translate(a[0], a[1]); g.rotate(ang);
      const rod = () => { g.beginPath(); g.rect(barrel * 0.6, -rw / 2, L - barrel * 0.6, rw); };
      rod(); g.fillStyle = th.id === 'brutal' ? '#E9E5D6' : '#D9CDB8'; g.fill(); g.strokeStyle = ink; g.lineWidth = lw * 0.7; g.stroke();
      const body = () => { g.beginPath(); g.roundRect(-bw * 0.3, -bw / 2, barrel, bw, th.round ? 3 * k : 0); };
      if (sh) { g.save(); g.translate(sh[0], sh[1]); body(); g.fillStyle = ink; g.fill(); g.restore(); }
      body(); g.fillStyle = th.motor; g.fill();
      if (isSel('motor', mo.id)) halo(() => g.stroke());
      g.strokeStyle = ink; g.lineWidth = lw * 0.8; g.stroke();
      g.restore();
    } else {
      const R = 21 * k;
      g.save(); g.translate(a[0], a[1]);
      const dir = mo.law && mo.law.reverse ? -1 : 1;
      const a0 = -0.35 * Math.PI, a1 = a0 - dir * 1.55 * Math.PI;
      const sweep = () => { g.beginPath(); g.arc(0, 0, R, a0, a1, dir > 0); };
      if (isSel('motor', mo.id)) halo(() => { sweep(); g.stroke(); });
      if (th.id === 'brutal') { sweep(); g.strokeStyle = ink; g.lineWidth = 6.5 * k; g.stroke(); }
      sweep(); g.strokeStyle = th.motor; g.lineWidth = (th.id === 'brutal' ? 3.6 : 2) * k; g.stroke();
      const ex = R * Math.cos(a1), ey = R * Math.sin(a1), tx = -Math.sin(a1) * -dir, ty = Math.cos(a1) * -dir;
      arrowHead(g, ex + tx * 5 * k, ey + ty * 5 * k, tx, ty, 10 * k, 6 * k);
      g.fillStyle = th.motor; g.fill(); if (th.id === 'brutal') { g.strokeStyle = ink; g.lineWidth = 1.5 * k; g.stroke(); }
      g.restore();
    }
  }
  // ---- traces
  sc.traces && sc.traces.forEach((t, i) => {
    if (!t.pts || t.pts.length < 2) return;
    g.save();
    g.strokeStyle = th.trace[i % th.trace.length]; g.lineWidth = th.traceW * k; g.setLineDash(th.traceDash.map((v) => v * k)); g.lineJoin = 'round';
    g.beginPath(); t.pts.forEach((p, q) => (q ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.stroke();
    g.restore();
  });
  // ---- pins
  for (const p of m.points) {
    const s = at(p.id);
    if (!s) continue;
    const used = m.links.some((l) => l.points.includes(p.id)) || p.fixed;
    const bigR = (th.id === 'brutal' ? 7.5 : 5.2) * k, smallR = 3.2 * k;
    const r = p.mass ? bigR * 1.35 : used ? bigR : smallR;
    if (isSel('point', p.id) || isHov('point', p.id)) { g.beginPath(); g.arc(s[0], s[1], r + 5 * k, 0, TAU); g.fillStyle = th.id === 'brutal' ? 'rgba(37,99,235,.35)' : 'rgba(159,18,57,.25)'; g.fill(); }
    g.beginPath(); g.arc(s[0], s[1], r, 0, TAU);
    g.fillStyle = p.mass ? ink : th.pin.fill; g.fill();
    g.strokeStyle = th.pin.ring; g.lineWidth = (th.id === 'brutal' ? 2.4 : 1.3) * k; g.stroke();
    if (!p.mass && used) {
      g.beginPath(); g.arc(s[0], s[1], th.id === 'brutal' ? r * 0.45 : 1.6 * k, 0, TAU);
      g.fillStyle = th.pin.dot; g.fill();
      if (th.id === 'brutal') { g.strokeStyle = ink; g.lineWidth = 1.2 * k; g.stroke(); }
    }
  }
  // ---- slider blocks
  for (const s of m.sliders || []) {
    const p = at(s.point), a = at(s.a), b = at(s.b);
    if (!p || !a || !b) continue;
    const bw = 34 * k, bh = 20 * k;
    g.save(); g.translate(p[0], p[1]); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    const blk = () => { g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, th.round ? 2.5 * k : 0); };
    if (sh) { g.save(); g.translate(sh[0], sh[1]); blk(); g.fillStyle = ink; g.fill(); g.restore(); }
    blk(); g.fillStyle = th.id === 'brutal' ? th.sel : mix('#2F5D86', th.paper, 0.55); g.fill();
    if (isSel('slider', s.id)) halo(() => g.stroke());
    g.strokeStyle = ink; g.lineWidth = lw * 0.85; g.stroke();
    g.beginPath(); g.arc(0, 0, 4.5 * k, 0, TAU); g.fillStyle = th.pin.fill; g.fill(); g.strokeStyle = ink; g.lineWidth = 1.4 * k; g.stroke();
    g.restore();
  }
  // ---- applied forces and torques
  const bigArrow = (x, y, ux, uy, len, color) => {
    const ex = x + ux * len, ey = y + uy * len, hl = Math.min(13 * k, len * 0.4), hw = hl * 0.48;
    g.save(); g.lineCap = 'round';
    if (th.id === 'brutal') { g.strokeStyle = ink; g.lineWidth = 6 * k; g.beginPath(); g.moveTo(x, y); g.lineTo(ex - ux * hl * 0.6, ey - uy * hl * 0.6); g.stroke(); }
    g.strokeStyle = color; g.lineWidth = (th.id === 'brutal' ? 3 : 1.8) * k; g.beginPath(); g.moveTo(x, y); g.lineTo(ex - ux * hl * 0.6, ey - uy * hl * 0.6); g.stroke();
    arrowHead(g, ex, ey, ux, uy, hl, hw); g.fillStyle = color; g.fill(); if (th.id === 'brutal') { g.strokeStyle = ink; g.lineWidth = 1.4 * k; g.stroke(); }
    g.restore();
  };
  for (const f of m.forces || []) {
    const s = at(f.point);
    if (!s || !(f.fx || f.fy)) continue;
    const mg = Math.hypot(f.fx, f.fy), ux = f.fx / mg, uy = -f.fy / mg, len = 46 * k;
    bigArrow(s[0] - ux * (len + 8 * k), s[1] - uy * (len + 8 * k), ux, uy, len, th.force);
  }
  for (const t of m.torques || []) {
    const l = m.links.find((q) => q.id === t.link);
    if (!l) continue;
    const ps = l.points.map(at).filter(Boolean);
    if (!ps.length) continue;
    const c = [ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length], R = 16 * k, dir = t.T >= 0 ? 1 : -1;
    g.save(); g.strokeStyle = th.force; g.lineWidth = 2.2 * k; g.beginPath(); g.arc(c[0], c[1], R, 0.2, 0.2 - dir * 1.5 * Math.PI, dir > 0); g.stroke();
    const a1 = 0.2 - dir * 1.5 * Math.PI, tx = Math.sin(a1) * dir, ty = -Math.cos(a1) * dir;
    arrowHead(g, c[0] + R * Math.cos(a1) + tx * 4 * k, c[1] + R * Math.sin(a1) + ty * 4 * k, tx, ty, 9 * k, 5 * k); g.fillStyle = th.force; g.fill(); g.restore();
  }
  // ---- velocity / acceleration / joint-force vectors
  for (const v of sc.vectors || []) {
    const mg = Math.hypot(v.dx, v.dy);
    const vl = (v.len / 1000) * z; // vector lengths arrive in mm
    if (!(mg > 0) || !(vl > 3)) continue;
    const col = v.color === 'vel' ? th.vel : v.color === 'acc' ? th.acc2 : th.force;
    bigArrow(X(v.x), Y(v.y), v.dx / mg, -v.dy / mg, Math.min(vl, 400 * k), col);
  }
  // ---- instant centres
  for (const mk of sc.marks || []) {
    const x = X(mk.x), y = Y(mk.y), r = 6 * k;
    g.strokeStyle = th.acc2; g.lineWidth = 2 * k;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x - r, y + r); g.lineTo(x + r, y - r); g.stroke();
  }
  // ---- tool preview
  const gh = sc.ghost;
  if (gh) {
    const col = th.id === 'brutal' ? th.sel : th.acc;
    g.strokeStyle = col; g.lineWidth = 1.8 * k; g.setLineDash([6 * k, 4 * k]);
    for (const [a, b] of gh.lines || []) { g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); g.stroke(); }
    g.setLineDash([]);
    for (const r of gh.rings || []) { g.beginPath(); g.arc(X(r.x), Y(r.y), (r.r || 7) * k, 0, TAU); g.stroke(); }
    g.fillStyle = col;
    for (const d of gh.dots || []) { g.beginPath(); g.arc(X(d.x), Y(d.y), 3.5 * k, 0, TAU); g.fill(); }
    if (gh.gear) { // gear-placement preview: pitch and outside circles
      for (const c of gh.gear) { g.setLineDash([9 * k, 3 * k, 2 * k, 3 * k]); g.beginPath(); g.arc(X(c.x), Y(c.y), c.r * z, 0, TAU); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(X(c.x), Y(c.y), c.ro * z, 0, TAU); g.stroke(); }
    }
  }
}

// Camera that fits world bounds [x0,y0,x1,y1] (m) into a W×H box with a margin (fraction).
export function fitCam(b, W, H, margin = 0.12) {
  const w = Math.max(b[2] - b[0], 1e-3), h = Math.max(b[3] - b[1], 1e-3);
  const z = Math.min((W * (1 - 2 * margin)) / w, (H * (1 - 2 * margin)) / h);
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  const X = (x) => W / 2 + (x - cx) * z, Y = (y) => H / 2 - (y - cy) * z;
  X.inv = (px) => cx + (px - W / 2) / z; Y.inv = (py) => cy - (py - H / 2) / z;
  return { X, Y, z };
}
// World bounds of a model at a pose, including gears and traces (m).
export function sceneBounds(model, pos, traces = []) {
  const xs = [], ys = [];
  for (const p of model.points) { const q = pos(p.id); if (q) { xs.push(q[0]); ys.push(q[1]); } }
  for (const b of gearBodies(model)) { const q = pos(b.axis); if (q) { const r = b.internal ? b.r * 1.15 : b.r * 1.12; xs.push(q[0] - r, q[0] + r); ys.push(q[1] - r, q[1] + r); } }
  for (const t of traces) for (const p of t.pts) { xs.push(p[0]); ys.push(p[1]); }
  if (!xs.length) return [-0.1, -0.08, 0.1, 0.08];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
