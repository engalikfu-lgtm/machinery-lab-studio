// Machinery Lab — solver engine
// Planar multibody kinematics and dynamics in natural (fully Cartesian) coordinates.
// The unknowns are the x,y coordinates of the moving points. Rigid links, sliders and
// drivers add constraint equations Φ(q,t)=0, solved with Newton–Raphson; velocities and
// accelerations come from the same Jacobian. Dynamics uses the constant natural-coordinate
// mass matrix of each link. Units: SI (m, kg, s, N, rad).

export const G0 = 9.80665;

// ---------------------------------------------------------------- linear algebra
function cholSolve(A, b) {
  // A: symmetric positive (semi)definite, array of Float64Array, modified in place.
  const n = b.length;
  for (let j = 0; j < n; j++) {
    const Aj = A[j];
    let s = Aj[j];
    for (let k = 0; k < j; k++) s -= Aj[k] * Aj[k];
    const d = s > 1e-300 ? Math.sqrt(s) : 1e-150;
    Aj[j] = d;
    for (let i = j + 1; i < n; i++) {
      const Ai = A[i];
      let t = Ai[j];
      for (let k = 0; k < j; k++) t -= Ai[k] * Aj[k];
      Ai[j] = t / d;
    }
  }
  const y = Float64Array.from(b);
  for (let i = 0; i < n; i++) {
    let s = y[i];
    const Ai = A[i];
    for (let k = 0; k < i; k++) s -= Ai[k] * y[k];
    y[i] = s / Ai[i];
  }
  for (let i = n - 1; i >= 0; i--) {
    let s = y[i];
    for (let k = i + 1; k < n; k++) s -= A[k][i] * y[k];
    y[i] = s / A[i][i];
  }
  return y;
}

export function luSolve(A0, b0) {
  const n = b0.length;
  const A = A0.map((r) => Float64Array.from(r));
  const x = Float64Array.from(b0);
  let amax = 0;
  for (const r of A) for (const v of r) amax = Math.max(amax, Math.abs(v));
  for (let k = 0; k < n; k++) {
    let p = k, mx = Math.abs(A[k][k]);
    for (let i = k + 1; i < n; i++) { const v = Math.abs(A[i][k]); if (v > mx) { mx = v; p = i; } }
    if (mx <= 1e-14 * amax) return null;
    if (p !== k) { const t = A[p]; A[p] = A[k]; A[k] = t; const u = x[p]; x[p] = x[k]; x[k] = u; }
    const Ak = A[k], d = Ak[k];
    for (let i = k + 1; i < n; i++) {
      const Ai = A[i], f = Ai[k] / d;
      if (f !== 0) { for (let j = k; j < n; j++) Ai[j] -= f * Ak[j]; x[i] -= f * x[k]; }
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    let s = x[i]; const Ai = A[i];
    for (let j = i + 1; j < n; j++) s -= Ai[j] * x[j];
    x[i] = s / Ai[i];
  }
  return x;
}

function gram(J, mu) {
  const m = J.length;
  const A = Array.from({ length: m }, () => new Float64Array(m));
  let dmax = 0;
  for (let i = 0; i < m; i++) {
    const Ji = J[i];
    for (let j = 0; j <= i; j++) {
      const Jj = J[j]; let s = 0;
      for (let k = 0; k < Ji.length; k++) s += Ji[k] * Jj[k];
      A[i][j] = A[j][i] = s;
    }
    dmax = Math.max(dmax, A[i][i]);
  }
  const reg = mu * dmax + 1e-300;
  for (let i = 0; i < m; i++) A[i][i] += reg;
  return A;
}

// Minimum-norm solution of J x = r (least squares if inconsistent). J: m rows of length n.
export function minNorm(J, r, n, mu = 1e-11) {
  const m = J.length;
  const x = new Float64Array(n);
  if (m === 0) return x;
  const y = cholSolve(gram(J, mu), r);
  for (let i = 0; i < m; i++) { const Ji = J[i], yi = y[i]; for (let k = 0; k < n; k++) x[k] += Ji[k] * yi; }
  return x;
}

// Least-squares λ for Jᵀ λ = b  →  λ = (J Jᵀ)⁻¹ J b
function lsqT(J, b, mu = 1e-11) {
  const m = J.length;
  if (m === 0) return new Float64Array(0);
  const Jb = new Float64Array(m);
  for (let i = 0; i < m; i++) { let s = 0; const Ji = J[i]; for (let k = 0; k < b.length; k++) s += Ji[k] * b[k]; Jb[i] = s; }
  return cholSolve(gram(J, mu), Jb);
}

export function matRank(J, n, tol = 1e-9) {
  const A = J.map((r) => Float64Array.from(r));
  const m = A.length;
  let amax = 0;
  for (const r of A) for (const v of r) amax = Math.max(amax, Math.abs(v));
  if (amax === 0) return 0;
  const cols = Array.from({ length: n }, (_, i) => i);
  let rank = 0;
  for (let k = 0; k < Math.min(m, n); k++) {
    let bi = -1, bj = -1, mx = tol * amax;
    for (let i = k; i < m; i++) for (let j = k; j < n; j++) { const v = Math.abs(A[i][cols[j]]); if (v > mx) { mx = v; bi = i; bj = j; } }
    if (bi < 0) break;
    [A[k], A[bi]] = [A[bi], A[k]];
    [cols[k], cols[bj]] = [cols[bj], cols[k]];
    const piv = A[k][cols[k]];
    for (let i = k + 1; i < m; i++) {
      const f = A[i][cols[k]] / piv;
      if (f !== 0) for (let j = k; j < n; j++) A[i][cols[j]] -= f * A[k][cols[j]];
    }
    rank++;
  }
  return rank;
}

// ---------------------------------------------------------------- motion laws
// Each returns [value, rate, acceleration] at time t, as an offset from the start value.
export function makeLaw(law) {
  const L = law || { type: 'speed', rate: 0 };
  const sgn = L.reverse ? -1 : 1;
  switch (L.type) {
    case 'speed': { // constant rate: rate in units/s
      const w = (L.rate || 0) * sgn;
      return (t) => [w * t, w, 0];
    }
    case 'oscillate': { // amp, freq (Hz), phase start at 0
      const A = (L.amp || 0) * sgn, om = 2 * Math.PI * (L.freq || 1);
      return (t) => [A * Math.sin(om * t), A * om * Math.cos(om * t), -A * om * om * Math.sin(om * t)];
    }
    case 'cycle': { // rise (cycloidal) - dwell - return (cycloidal) - dwell, periodic
      const S = (L.stroke || 0) * sgn;
      const tr = Math.max(1e-6, L.tRise || 1), td1 = Math.max(0, L.tDwell1 || 0);
      const tf = Math.max(1e-6, L.tReturn || 1), td2 = Math.max(0, L.tDwell2 || 0);
      const T = tr + td1 + tf + td2;
      const cyc = (tau, dur, s0, ds) => {
        const u = tau / dur, k = 2 * Math.PI;
        return [s0 + ds * (u - Math.sin(k * u) / k), (ds / dur) * (1 - Math.cos(k * u)), (ds / (dur * dur)) * k * Math.sin(k * u)];
      };
      return (t) => {
        let tau = ((t % T) + T) % T;
        if (tau < tr) return cyc(tau, tr, 0, S);
        tau -= tr; if (tau < td1) return [S, 0, 0];
        tau -= td1; if (tau < tf) return cyc(tau, tf, S, -S);
        return [0, 0, 0];
      };
    }
    case 'poly5': { // smooth rise from 0 to stroke over duration, then hold
      const S = (L.stroke || 0) * sgn, T = Math.max(1e-6, L.duration || 1);
      return (t) => {
        if (t >= T) return [S, 0, 0];
        if (t <= 0) return [0, 0, 0];
        const u = t / T;
        return [S * (10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5), (S / T) * (30 * u ** 2 - 60 * u ** 3 + 30 * u ** 4), (S / (T * T)) * (60 * u - 180 * u ** 2 + 120 * u ** 3)];
      };
    }
    default: return () => [0, 0, 0];
  }
}

export function lawPeriod(law) {
  if (!law) return 0;
  switch (law.type) {
    case 'speed': return law.rate ? (2 * Math.PI) / Math.abs(law.rate) : 0;
    case 'oscillate': return law.freq ? 1 / law.freq : 0;
    case 'cycle': return (law.tRise || 1) + (law.tDwell1 || 0) + (law.tReturn || 1) + (law.tDwell2 || 0);
    case 'poly5': return (law.duration || 1) * 1.25;
    default: return 0;
  }
}

// ---------------------------------------------------------------- compile
// model: { points:[{id,x,y,fixed}], links:[{id,points:[ids],mass:{m,IG,cg:[x,y]}}],
//   sliders:[{id,point,a,b}], motors:[{id,kind:'rotary'|'linear',a,b,link?,law,mode,torque}],
//   springs:[{id,p1,p2,k,L0,c}], forces:[{id,point,fx,fy}], torques:[{id,link,T}],
//   gravity:{on,g} }
export function compile(model, opts = {}) {
  const warnings = [];
  const pts = model.points || [];
  const np = pts.length;
  const idx = new Map(pts.map((p, k) => [p.id, k]));
  const P0 = new Float64Array(2 * np);
  pts.forEach((p, k) => { P0[2 * k] = p.x; P0[2 * k + 1] = p.y; });
  const fixed = pts.map((p) => !!p.fixed);
  const used = new Array(np).fill(false);
  const K = (id) => idx.get(id);

  const cons = [];
  const links = [];
  let Lc = 0;

  for (const l of model.links || []) {
    const ks = (l.points || []).map(K).filter((k) => k !== undefined);
    if (ks.length < 2) { warnings.push(`Link ${l.name || l.id} needs at least two points.`); continue; }
    const [i, j] = ks;
    const dx = P0[2 * j] - P0[2 * i], dy = P0[2 * j + 1] - P0[2 * i + 1];
    const L = Math.hypot(dx, dy);
    if (L < 1e-9) { warnings.push(`Link ${l.name || l.id}: its first two points coincide.`); continue; }
    Lc = Math.max(Lc, L);
    ks.forEach((k) => (used[k] = true));
    const li = links.length;
    const m = l.mass || {};
    const mass = Math.max(0, +m.m || 0);
    const cgx = m.cg ? m.cg[0] : (P0[2 * i] + P0[2 * j]) / 2;
    const cgy = m.cg ? m.cg[1] : (P0[2 * i + 1] + P0[2 * j + 1]) / 2;
    const rx = cgx - P0[2 * i], ry = cgy - P0[2 * i + 1];
    const xi = (rx * dx + ry * dy) / L, eta = (-rx * dy + ry * dx) / L;
    const IG = Math.max(0, +m.IG || 0);
    const Ii = IG + mass * (xi * xi + eta * eta);
    const a11 = mass - (2 * mass * xi) / L + Ii / (L * L);
    const a12 = (mass * xi) / L - Ii / (L * L);
    const r = (mass * eta) / L;
    const a22 = Ii / (L * L);
    const Me = [
      [a11, 0, a12, -r],
      [0, a11, r, a12],
      [a12, r, a22, 0],
      [-r, a12, 0, a22],
    ];
    links.push({ id: l.id, name: l.name || l.id, ks, i, j, L, mass, IG, xi, eta, Me });
    if (!(fixed[i] && fixed[j])) cons.push({ type: 'dist', i, j, L2: L * L, owner: li });
    for (let n = 2; n < ks.length; n++) {
      const k = ks[n];
      const ex = P0[2 * k] - P0[2 * i], ey = P0[2 * k + 1] - P0[2 * i + 1];
      const a = (ex * dx + ey * dy) / (L * L), b = (-ex * dy + ey * dx) / (L * L);
      if (!(fixed[i] && fixed[j] && fixed[k])) cons.push({ type: 'lin', k, i, j, a, b, owner: li });
    }
  }
  const linkIndex = new Map(links.map((l, n) => [l.id, n]));
  const linkWith = (ka, kb) => links.findIndex((l) => l.ks.includes(ka) && l.ks.includes(kb));

  for (const s of model.sliders || []) {
    const p = K(s.point), a = K(s.a), b = K(s.b);
    if (p === undefined || a === undefined || b === undefined) { warnings.push(`Slider ${s.name || s.id} is incomplete.`); continue; }
    used[p] = used[a] = used[b] = true;
    cons.push({ type: 'online', p, a, b, owner: linkWith(a, b), sid: s.id });
    Lc = Math.max(Lc, Math.hypot(P0[2 * b] - P0[2 * a], P0[2 * b + 1] - P0[2 * a + 1]));
  }

  // Gear meshes and belts: N_A(θ_A−θ_C) + s·N_B(θ_B−θ_C) = 0, s = +1 external, −1 internal/belt; C = carrier (ground if none)
  for (const gr of model.gears || []) {
    const LA = linkIndex.get(gr.linkA), LB = gr.linkB ? linkIndex.get(gr.linkB) : null, LC = gr.carrier ? linkIndex.get(gr.carrier) : null;
    if (LA === undefined || LB === undefined || LC === undefined) { warnings.push(`Gear pair ${gr.name || gr.id} is incomplete.`); continue; }
    const NA = +gr.NA || 1, NB = +gr.NB || 1, sg = gr.kind === 'external' ? 1 : -1;
    const terms = [];
    const term = (li, coef) => { if (li === null || li === undefined || !coef) return; const l = links[li]; const dx = P0[2 * l.j] - P0[2 * l.i], dy = P0[2 * l.j + 1] - P0[2 * l.i + 1], L = Math.hypot(dx, dy); terms.push({ li, i: l.i, j: l.j, coef, r0x: dx / L, r0y: dy / L, rx: dx / L, ry: dy / L, base: 0 }); };
    term(LA, NA); term(LB, sg * NB); term(LC, -(NA + sg * NB));
    cons.push({ type: 'gear', terms, owner: -1, gid: gr.id });
  }

  const drivers = [];
  const motorLoads = [];
  const dynMode = !!opts.forward;
  const PS = opts.P0 || P0; // drivers start from this pose (design pose unless the user dragged the mechanism)
  for (const mo of model.motors || []) {
    const a = K(mo.a), b = K(mo.b);
    if (a === undefined || b === undefined) { warnings.push(`Actuator ${mo.name || mo.id} is incomplete.`); continue; }
    used[a] = used[b] = true;
    const dx = PS[2 * b] - PS[2 * a], dy = PS[2 * b + 1] - PS[2 * a + 1];
    const law = makeLaw(mo.law);
    const asForce = dynMode && mo.mode === 'torque';
    if (mo.kind === 'linear') {
      const L0 = Math.hypot(dx, dy);
      if (asForce) { motorLoads.push({ kind: 'linear', a, b, mo }); continue; }
      drivers.push({ id: mo.id, kind: 'linear', ci: cons.length });
      cons.push({ type: 'ddist', i: a, j: b, L0, law, owner: -1, mid: mo.id });
    } else {
      const th0 = Math.atan2(dy, dx);
      const owner = mo.link ? (linkIndex.has(mo.link) ? linkIndex.get(mo.link) : linkWith(a, b)) : linkWith(a, b);
      if (asForce) { motorLoads.push({ kind: 'rotary', a, b, mo, owner }); continue; }
      drivers.push({ id: mo.id, kind: 'rotary', ci: cons.length });
      cons.push({ type: 'dang', i: a, j: b, th0, law, owner, mid: mo.id });
    }
  }

  // Variables: moving points that take part in something.
  const vmap = new Int32Array(np).fill(-1);
  let nv = 0;
  for (let k = 0; k < np; k++) if (used[k] && !fixed[k]) { vmap[k] = nv; nv += 2; }
  let m = 0;
  for (const c of cons) { c.row = m; c.rows = c.type === 'lin' ? 2 : 1; m += c.rows; }

  const springs = [];
  for (const s of model.springs || []) {
    const a = K(s.p1), b = K(s.p2);
    if (a === undefined || b === undefined) continue;
    const L0 = s.L0 != null && s.L0 !== '' ? +s.L0 : Math.hypot(P0[2 * b] - P0[2 * a], P0[2 * b + 1] - P0[2 * a + 1]);
    springs.push({ id: s.id, a, b, k: +s.k || 0, c: +s.c || 0, L0 });
  }
  const forces = (model.forces || []).map((f) => ({ id: f.id, k: K(f.point), fx: +f.fx || 0, fy: +f.fy || 0 })).filter((f) => f.k !== undefined);
  const torques = (model.torques || []).map((t) => ({ id: t.id, li: linkIndex.get(t.link), T: +t.T || 0 })).filter((t) => t.li !== undefined);
  const g = model.gravity && model.gravity.on ? (+model.gravity.g || G0) : 0;
  const pmass = pts.map((p) => Math.max(0, +p.mass || 0));

  return { model, np, idx, ids: pts.map((p) => p.id), fixed, used, P0, vmap, nv, cons, m, links, linkIndex, drivers, motorLoads, springs, forces, torques, g, pmass, Lc: Lc || 1, warnings };
}

// ---------------------------------------------------------------- constraints
function evalPhi(sys, P, t) {
  const phi = new Float64Array(sys.m);
  for (const c of sys.cons) {
    const r = c.row;
    switch (c.type) {
      case 'dist': {
        const dx = P[2 * c.j] - P[2 * c.i], dy = P[2 * c.j + 1] - P[2 * c.i + 1];
        phi[r] = dx * dx + dy * dy - c.L2; break;
      }
      case 'lin': {
        const xi = P[2 * c.i], yi = P[2 * c.i + 1], dx = P[2 * c.j] - xi, dy = P[2 * c.j + 1] - yi;
        phi[r] = P[2 * c.k] - xi - c.a * dx + c.b * dy;
        phi[r + 1] = P[2 * c.k + 1] - yi - c.a * dy - c.b * dx; break;
      }
      case 'online': {
        const ux = P[2 * c.b] - P[2 * c.a], uy = P[2 * c.b + 1] - P[2 * c.a + 1];
        const wx = P[2 * c.p] - P[2 * c.a], wy = P[2 * c.p + 1] - P[2 * c.a + 1];
        phi[r] = ux * wy - uy * wx; break;
      }
      case 'dang': {
        const th = c.th0 + c.law(t)[0];
        const dx = P[2 * c.j] - P[2 * c.i], dy = P[2 * c.j + 1] - P[2 * c.i + 1];
        phi[r] = dx * Math.sin(th) - dy * Math.cos(th); break;
      }
      case 'ddist': {
        const L = c.L0 + c.law(t)[0];
        const dx = P[2 * c.j] - P[2 * c.i], dy = P[2 * c.j + 1] - P[2 * c.i + 1];
        phi[r] = dx * dx + dy * dy - L * L; break;
      }
      case 'gear': {
        let v = 0;
        for (const tm of c.terms) v += tm.coef * termAngle(tm, P);
        phi[r] = v * sys.Lc * sys.Lc; break; // scaled to length² like the other rows
      }
    }
  }
  return phi;
}

function termAngle(tm, P) {
  const dx = P[2 * tm.j] - P[2 * tm.i], dy = P[2 * tm.j + 1] - P[2 * tm.i + 1];
  return tm.base + Math.atan2(tm.rx * dy - tm.ry * dx, tm.rx * dx + tm.ry * dy);
}
// Gear constraints track link angles incrementally: re-anchor them at an accepted pose, or reset to the design pose.
export function rebaseGears(sys, P) {
  for (const c of sys.cons) if (c.type === 'gear') for (const tm of c.terms) {
    const th = termAngle(tm, P);
    const dx = P[2 * tm.j] - P[2 * tm.i], dy = P[2 * tm.j + 1] - P[2 * tm.i + 1], L = Math.hypot(dx, dy) || 1;
    tm.rx = dx / L; tm.ry = dy / L; tm.base = th;
  }
}
export function resetGears(sys) {
  for (const c of sys.cons) if (c.type === 'gear') for (const tm of c.terms) { tm.rx = tm.r0x; tm.ry = tm.r0y; tm.base = 0; }
}

// Calls cb(row, pointIndex, dφ/dx, dφ/dy, constraint, owner) for every point of every constraint (fixed included).
function forGrad(sys, P, t, cb) {
  for (const c of sys.cons) {
    const r = c.row;
    switch (c.type) {
      case 'dist': case 'ddist': {
        const dx = P[2 * c.j] - P[2 * c.i], dy = P[2 * c.j + 1] - P[2 * c.i + 1];
        cb(r, c.i, -2 * dx, -2 * dy, c); cb(r, c.j, 2 * dx, 2 * dy, c); break;
      }
      case 'lin':
        cb(r, c.k, 1, 0, c); cb(r, c.i, -1 + c.a, -c.b, c); cb(r, c.j, -c.a, c.b, c);
        cb(r + 1, c.k, 0, 1, c); cb(r + 1, c.i, c.b, -1 + c.a, c); cb(r + 1, c.j, -c.b, -c.a, c); break;
      case 'online': {
        const xa = P[2 * c.a], ya = P[2 * c.a + 1], xb = P[2 * c.b], yb = P[2 * c.b + 1], xp = P[2 * c.p], yp = P[2 * c.p + 1];
        cb(r, c.p, -(yb - ya), xb - xa, c);
        cb(r, c.a, yb - yp, xp - xb, c);
        cb(r, c.b, yp - ya, -(xp - xa), c); break;
      }
      case 'dang': {
        const th = c.th0 + c.law(t)[0], s = Math.sin(th), co = Math.cos(th);
        cb(r, c.i, -s, co, c); cb(r, c.j, s, -co, c); break;
      }
      case 'gear': {
        const sc = sys.Lc * sys.Lc;
        for (const tm of c.terms) {
          const dx = P[2 * tm.j] - P[2 * tm.i], dy = P[2 * tm.j + 1] - P[2 * tm.i + 1], L2 = dx * dx + dy * dy;
          const f = (tm.coef * sc) / L2;
          cb(r, tm.j, -dy * f, dx * f, c, tm.li); cb(r, tm.i, dy * f, -dx * f, c, tm.li);
        }
        break;
      }
    }
  }
}

function jacobian(sys, P, t) {
  const J = Array.from({ length: sys.m }, () => new Float64Array(sys.nv));
  forGrad(sys, P, t, (r, k, gx, gy) => {
    const v = sys.vmap[k];
    if (v >= 0) { J[r][v] += gx; J[r][v + 1] += gy; }
  });
  return J;
}

function evalPhit(sys, P, t) {
  const out = new Float64Array(sys.m);
  for (const c of sys.cons) {
    if (c.type === 'dang') {
      const [o, w] = c.law(t), th = c.th0 + o;
      const dx = P[2 * c.j] - P[2 * c.i], dy = P[2 * c.j + 1] - P[2 * c.i + 1];
      out[c.row] = w * (dx * Math.cos(th) + dy * Math.sin(th));
    } else if (c.type === 'ddist') {
      const [o, v] = c.law(t), L = c.L0 + o;
      out[c.row] = -2 * L * v;
    }
  }
  return out;
}

// γ such that Φq q̈ = γ
function evalGamma(sys, P, V, t) {
  const out = new Float64Array(sys.m);
  for (const c of sys.cons) {
    const r = c.row;
    switch (c.type) {
      case 'dist': {
        const vx = V[2 * c.j] - V[2 * c.i], vy = V[2 * c.j + 1] - V[2 * c.i + 1];
        out[r] = -2 * (vx * vx + vy * vy); break;
      }
      case 'online': {
        const ux = V[2 * c.b] - V[2 * c.a], uy = V[2 * c.b + 1] - V[2 * c.a + 1];
        const wx = V[2 * c.p] - V[2 * c.a], wy = V[2 * c.p + 1] - V[2 * c.a + 1];
        out[r] = -2 * (ux * wy - uy * wx); break;
      }
      case 'dang': {
        const [o, w, al] = c.law(t), th = c.th0 + o, s = Math.sin(th), co = Math.cos(th);
        const dx = P[2 * c.j] - P[2 * c.i], dy = P[2 * c.j + 1] - P[2 * c.i + 1];
        const vx = V[2 * c.j] - V[2 * c.i], vy = V[2 * c.j + 1] - V[2 * c.i + 1];
        out[r] = -(2 * w * (vx * co + vy * s) + al * (dx * co + dy * s) - w * w * (dx * s - dy * co)); break;
      }
      case 'ddist': {
        const [o, v, a] = c.law(t), L = c.L0 + o;
        const vx = V[2 * c.j] - V[2 * c.i], vy = V[2 * c.j + 1] - V[2 * c.i + 1];
        out[r] = -(2 * (vx * vx + vy * vy) - 2 * v * v - 2 * L * a); break;
      }
      case 'gear': {
        let g = 0;
        for (const tm of c.terms) {
          const dx = P[2 * tm.j] - P[2 * tm.i], dy = P[2 * tm.j + 1] - P[2 * tm.i + 1];
          const vx = V[2 * tm.j] - V[2 * tm.i], vy = V[2 * tm.j + 1] - V[2 * tm.i + 1];
          const L2 = dx * dx + dy * dy;
          g += (tm.coef * 2 * (dx * vx + dy * vy) * (dx * vy - dy * vx)) / (L2 * L2);
        }
        out[r] = g * sys.Lc * sys.Lc; break;
      }
    }
  }
  return out;
}

function addVar(sys, P, dq) {
  for (let k = 0; k < sys.np; k++) { const v = sys.vmap[k]; if (v >= 0) { P[2 * k] += dq[v]; P[2 * k + 1] += dq[v + 1]; } }
}
function scatter(sys, x) {
  const out = new Float64Array(2 * sys.np);
  for (let k = 0; k < sys.np; k++) { const v = sys.vmap[k]; if (v >= 0) { out[2 * k] = x[v]; out[2 * k + 1] = x[v + 1]; } }
  return out;
}
function gather(sys, X) {
  const out = new Float64Array(sys.nv);
  for (let k = 0; k < sys.np; k++) { const v = sys.vmap[k]; if (v >= 0) { out[v] = X[2 * k]; out[v + 1] = X[2 * k + 1]; } }
  return out;
}

function phiNorm(sys, phi) {
  let e = 0;
  for (const c of sys.cons) {
    const sc = c.type === 'dist' || c.type === 'ddist' || c.type === 'online' || c.type === 'gear' ? sys.Lc : 1;
    for (let q = 0; q < c.rows; q++) e = Math.max(e, Math.abs(phi[c.row + q]) / sc);
  }
  return e / sys.Lc;
}

export function solvePosition(sys, P, t, maxIt = 40, tol = 1e-11) {
  let err = Infinity;
  for (let it = 0; it < maxIt; it++) {
    const phi = evalPhi(sys, P, t);
    err = phiNorm(sys, phi);
    if (err < tol) return { ok: true, err, it };
    const J = jacobian(sys, P, t);
    for (let i = 0; i < phi.length; i++) phi[i] = -phi[i];
    const dq = minNorm(J, phi, sys.nv);
    let nrm = 0;
    for (let i = 0; i < dq.length; i++) nrm = Math.max(nrm, Math.abs(dq[i]));
    const lim = 0.25 * sys.Lc;
    if (nrm > lim) for (let i = 0; i < dq.length; i++) dq[i] *= lim / nrm;
    addVar(sys, P, dq);
    if (!isFinite(nrm)) return { ok: false, err: Infinity, it };
  }
  const phi = evalPhi(sys, P, t);
  err = phiNorm(sys, phi);
  return { ok: err < 1e-8, err, it: maxIt };
}

export function velocity(sys, P, t, J = jacobian(sys, P, t)) {
  const r = evalPhit(sys, P, t);
  for (let i = 0; i < r.length; i++) r[i] = -r[i];
  return scatter(sys, minNorm(J, r, sys.nv));
}
export function acceleration(sys, P, V, t, J = jacobian(sys, P, t)) {
  return scatter(sys, minNorm(J, evalGamma(sys, P, V, t), sys.nv));
}

// Degrees of freedom at pose P: with and without the drivers.
export function dofInfo(sys, P = sys.P0, t = 0) {
  if (P === sys.P0) resetGears(sys);
  const J = jacobian(sys, P, t);
  const driverRows = new Set();
  for (const c of sys.cons) if (c.type === 'dang' || c.type === 'ddist') driverRows.add(c.row);
  const Jm = J.filter((_, r) => !driverRows.has(r));
  const rankAll = matRank(J, sys.nv);
  const rankMech = matRank(Jm, sys.nv);
  return {
    nv: sys.nv,
    mechDOF: sys.nv - rankMech,
    freeDOF: sys.nv - rankAll,
    redundant: Jm.length - rankMech,
    drivers: driverRows.size,
    driverConflict: driverRows.size - (rankAll - rankMech),
  };
}

// Interactive drag: move point k toward target while keeping constraints (drivers excluded).
export function dragTo(sys, P, k, tx, ty, t = 0) {
  const v = sys.vmap[k];
  if (v < 0) return false;
  for (let pass = 0; pass < 6; pass++) {
    const J = jacobian(sys, P, t);
    const e = new Float64Array(sys.nv);
    e[v] = tx - P[2 * k]; e[v + 1] = ty - P[2 * k + 1];
    const lim = 0.15 * sys.Lc, n = Math.hypot(e[v], e[v + 1]);
    if (n < 1e-9 * sys.Lc) break;
    if (n > lim) { e[v] *= lim / n; e[v + 1] *= lim / n; }
    // project onto the null space of J: dq = e - Jᵀ (J Jᵀ)⁻¹ J e
    const Je = new Float64Array(sys.m);
    for (let i = 0; i < sys.m; i++) { let s = 0; for (let q = 0; q < sys.nv; q++) s += J[i][q] * e[q]; Je[i] = s; }
    const corr = minNorm(J, Je, sys.nv);
    for (let q = 0; q < sys.nv; q++) e[q] -= corr[q];
    const Pt = Float64Array.from(P);
    addVar(sys, Pt, e);
    const res = solvePosition(sys, Pt, t, 30, 1e-10);
    if (!res.ok) break;
    rebaseGears(sys, Pt);
    P.set(Pt);
  }
  return true;
}

// ---------------------------------------------------------------- kinematic run
export function runKinematics(sys, { tEnd = 1, steps = 180, P0 = null } = {}) {
  const frames = [];
  resetGears(sys);
  let P = Float64Array.from(P0 || sys.P0);
  let V = null, A = null;
  let status = { ok: true, message: '' };
  const dt = tEnd / Math.max(1, steps);
  for (let s = 0; s <= steps; s++) {
    const t = s * dt;
    if (s > 0) for (let i = 0; i < P.length; i++) P[i] += V[i] * dt + 0.5 * A[i] * dt * dt;
    let res = solvePosition(sys, P, t);
    if (!res.ok && s > 0) {
      // retry from the previous frame with sub-steps
      const prev = frames[frames.length - 1];
      P = Float64Array.from(prev.P);
      for (let q = 1; q <= 8 && res.ok !== true; q++) { res = solvePosition(sys, P, prev.t + (dt * q) / 8, 60); if (!res.ok) break; }
      if (res.ok) res = solvePosition(sys, P, t, 60);
    }
    if (!res.ok) {
      status = { ok: false, message: s === 0 ? 'The mechanism cannot be assembled in its start position.' : `The mechanism locks up at t = ${t.toFixed(4)} s (limit or dead-centre position: the driver cannot move it further).`, t };
      break;
    }
    rebaseGears(sys, P);
    const J = jacobian(sys, P, t);
    V = velocity(sys, P, t, J);
    A = acceleration(sys, P, V, t, J);
    frames.push({ t, P: Float64Array.from(P), V, A, cond: conditionIndicator(J) });
  }
  return { frames, status };
}

function conditionIndicator(J) {
  // smallest pivot ratio of J Jᵀ (0 = singular, 1 = well conditioned); cheap proxy for dead-centre detection
  const m = J.length;
  if (!m) return 1;
  const A = gram(J, 0);
  let dmax = 0;
  for (let i = 0; i < m; i++) dmax = Math.max(dmax, A[i][i]);
  let minp = Infinity;
  for (let j = 0; j < m; j++) {
    const Aj = A[j];
    let s = Aj[j];
    for (let k = 0; k < j; k++) s -= Aj[k] * Aj[k];
    if (s < 1e-14 * dmax) { minp = 0; Aj[j] = 1e-150; } else { Aj[j] = Math.sqrt(s); minp = Math.min(minp, s / dmax); }
    for (let i = j + 1; i < m; i++) { let tt = A[i][j]; for (let k = 0; k < j; k++) tt -= A[i][k] * Aj[k]; A[i][j] = tt / Aj[j]; }
  }
  return Math.sqrt(Math.max(0, Math.min(1, minp)));
}

// ---------------------------------------------------------------- dynamics helpers
function massMatrix(sys) {
  const M = Array.from({ length: sys.nv }, () => new Float64Array(sys.nv));
  for (const l of sys.links) {
    const ix = [sys.vmap[l.i], sys.vmap[l.i] + 1, sys.vmap[l.j], sys.vmap[l.j] + 1];
    const ok = [sys.vmap[l.i] >= 0, sys.vmap[l.i] >= 0, sys.vmap[l.j] >= 0, sys.vmap[l.j] >= 0];
    for (let a = 0; a < 4; a++) if (ok[a]) for (let b = 0; b < 4; b++) if (ok[b]) M[ix[a]][ix[b]] += l.Me[a][b];
  }
  sys.pmass.forEach((pm, k) => { const v = sys.vmap[k]; if (pm && v >= 0) { M[v][v] += pm; M[v + 1][v + 1] += pm; } });
  return M;
}

export function linkKinematics(l, P, V, A) {
  const dx = P[2 * l.j] - P[2 * l.i], dy = P[2 * l.j + 1] - P[2 * l.i + 1];
  const L2 = dx * dx + dy * dy;
  const res = { angle: Math.atan2(dy, dx) };
  const fx = l.xi / l.L, fy = l.eta / l.L;
  res.G = [P[2 * l.i] + fx * dx - fy * dy, P[2 * l.i + 1] + fx * dy + fy * dx];
  if (V) {
    const vx = V[2 * l.j] - V[2 * l.i], vy = V[2 * l.j + 1] - V[2 * l.i + 1];
    res.omega = (dx * vy - dy * vx) / L2;
    res.vG = [V[2 * l.i] + fx * vx - fy * vy, V[2 * l.i + 1] + fx * vy + fy * vx];
    if (A) {
      const ax = A[2 * l.j] - A[2 * l.i], ay = A[2 * l.j + 1] - A[2 * l.i + 1];
      res.alpha = (dx * ay - dy * ax) / L2 - (2 * (dx * vx + dy * vy) * (dx * vy - dy * vx)) / (L2 * L2);
      res.aG = [A[2 * l.i] + fx * ax - fy * ay, A[2 * l.i + 1] + fx * ay + fy * ax];
    }
  }
  return res;
}

// Applied generalized forces (full point-coordinate vector, fixed points included) and
// per-link body loads (gravity + applied torques), used for joint forces.
function appliedForces(sys, P, V, t) {
  const Q = new Float64Array(2 * sys.np);
  const body = sys.links.map(() => new Float64Array(2 * sys.np));
  const add = (arr, k, fx, fy) => { arr[2 * k] += fx; arr[2 * k + 1] += fy; };
  const g = sys.g;
  sys.links.forEach((l, n) => {
    if (g && l.mass) {
      const m = l.mass, Sx = (m * l.xi) / l.L, Se = (m * l.eta) / l.L;
      // Q_i = (m - Sξ/L) g + (Sη/L) R g ; Q_j = (Sξ/L) g - (Sη/L) R g ; g = (0,-g), R g = (g, 0)
      add(body[n], l.i, Se * g, -(m - Sx) * g);
      add(body[n], l.j, -Se * g, -Sx * g);
    }
  });
  for (const tq of sys.torques) {
    const l = sys.links[tq.li];
    const dx = P[2 * l.j] - P[2 * l.i], dy = P[2 * l.j + 1] - P[2 * l.i + 1], L2 = dx * dx + dy * dy;
    const f = tq.T / L2;
    add(body[tq.li], l.j, -f * dy, f * dx); add(body[tq.li], l.i, f * dy, -f * dx);
  }
  const extra = { motorTorque: {}, motorForce: {}, spring: {} };
  for (const ml of sys.motorLoads) {
    const { a, b, mo } = ml;
    const dx = P[2 * b] - P[2 * a], dy = P[2 * b + 1] - P[2 * a + 1], L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
    const vx = V ? V[2 * b] - V[2 * a] : 0, vy = V ? V[2 * b + 1] - V[2 * a + 1] : 0;
    const tq = mo.torque || {};
    if (ml.kind === 'rotary') {
      const w = (dx * vy - dy * vx) / L2;
      let T = tq.type === 'dc' ? (+tq.stall || 0) * (1 - w / ((+tq.noLoad || 1) * (tq.reverse ? -1 : 1))) * (tq.reverse ? -1 : 1) : (+tq.T || 0);
      if (tq.type === 'dc') { const lim = Math.abs(+tq.stall || 0); T = Math.max(-lim, Math.min(lim, T)); }
      const f = T / L2;
      const tgt = ml.owner >= 0 ? body[ml.owner] : Q;
      add(tgt, b, -f * dy, f * dx); add(tgt, a, f * dy, -f * dx);
      extra.motorTorque[mo.id] = T;
    } else {
      const F = +tq.F || 0; // pushing force (extends)
      add(Q, b, (F * dx) / L, (F * dy) / L); add(Q, a, (-F * dx) / L, (-F * dy) / L);
      extra.motorForce[mo.id] = F;
    }
  }
  for (const s of sys.springs) {
    const dx = P[2 * s.b] - P[2 * s.a], dy = P[2 * s.b + 1] - P[2 * s.a + 1], L = Math.hypot(dx, dy) || 1e-12;
    const ux = dx / L, uy = dy / L;
    let ld = 0;
    if (V) ld = (V[2 * s.b] - V[2 * s.a]) * ux + (V[2 * s.b + 1] - V[2 * s.a + 1]) * uy;
    const T = s.k * (L - s.L0) + s.c * ld; // tension
    add(Q, s.a, T * ux, T * uy); add(Q, s.b, -T * ux, -T * uy);
    extra.spring[s.id] = T;
  }
  for (const f of sys.forces) add(Q, f.k, f.fx, f.fy);
  if (g) sys.pmass.forEach((pm, k) => { if (pm) add(Q, k, 0, -pm * g); });
  for (const b of body) for (let i = 0; i < Q.length; i++) Q[i] += b[i];
  return { Q, body, extra };
}

function energies(sys, P, V) {
  let KE = 0, PEg = 0, PEs = 0;
  for (const l of sys.links) {
    if (!l.mass && !l.IG) continue;
    const q = [V[2 * l.i], V[2 * l.i + 1], V[2 * l.j], V[2 * l.j + 1]];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) KE += 0.5 * q[a] * l.Me[a][b] * q[b];
    if (sys.g) PEg += l.mass * sys.g * linkKinematics(l, P).G[1];
  }
  for (const s of sys.springs) {
    const L = Math.hypot(P[2 * s.b] - P[2 * s.a], P[2 * s.b + 1] - P[2 * s.a + 1]);
    PEs += 0.5 * s.k * (L - s.L0) ** 2;
  }
  sys.pmass.forEach((pm, k) => {
    if (!pm) return;
    KE += 0.5 * pm * (V[2 * k] ** 2 + V[2 * k + 1] ** 2);
    PEg += pm * sys.g * P[2 * k + 1];
  });
  return { KE, PEg, PEs };
}

// Inverse dynamics and joint forces at one frame (kinematics already known).
export function frameDynamics(sys, fr) {
  const { P, V, A, t } = fr;
  const J = jacobian(sys, P, t);
  const M = massMatrix(sys);
  const { Q, body, extra } = appliedForces(sys, P, V, t);
  const a = gather(sys, A), Qv = gather(sys, Q);
  const rhs = new Float64Array(sys.nv);
  for (let i = 0; i < sys.nv; i++) { let s = Qv[i]; for (let k = 0; k < sys.nv; k++) s -= M[i][k] * a[k]; rhs[i] = s; }
  const lam = lsqT(J, rhs);
  // residual check: is the motion actually producible by the constraints?
  const out = { lam, effort: {}, power: {}, pin: {}, ground: {}, slider: {}, contact: [], ...extra };
  for (const d of sys.drivers) {
    const c = sys.cons[d.ci];
    const l = lam[c.row];
    const dx = P[2 * c.j] - P[2 * c.i], dy = P[2 * c.j + 1] - P[2 * c.i + 1];
    if (c.type === 'dang') {
      const [o, w] = c.law(t), th = c.th0 + o;
      const T = l * (dx * Math.cos(th) + dy * Math.sin(th));
      out.effort[d.id] = T; out.power[d.id] = T * w;
    } else {
      const [o, v] = c.law(t), L = c.L0 + o;
      const F = -2 * L * l;
      out.effort[d.id] = F; out.power[d.id] = F * v;
    }
  }
  // Joint (pin) forces on each link: F = (Mₑ aₑ − Qₑ)_p + Σ_owned λ ∇_p φ
  const pinAcc = sys.links.map(() => new Float64Array(2 * sys.np));
  sys.links.forEach((l, n) => {
    const q = [A[2 * l.i], A[2 * l.i + 1], A[2 * l.j], A[2 * l.j + 1]];
    const kk = [2 * l.i, 2 * l.i + 1, 2 * l.j, 2 * l.j + 1];
    for (let r = 0; r < 4; r++) { let s = 0; for (let c = 0; c < 4; c++) s += l.Me[r][c] * q[c]; pinAcc[n][kk[r]] += s; }
    for (let i = 0; i < pinAcc[n].length; i++) pinAcc[n][i] -= body[n][i];
  });
  forGrad(sys, P, t, (r, k, gx, gy, c, ow) => {
    const owner = ow !== undefined ? ow : c.owner;
    if (owner == null || owner < 0) return;
    if (c.type === 'online' && k === c.p) return; // contact force acts on the slider point (pin side)
    pinAcc[owner][2 * k] += lam[r] * gx;
    pinAcc[owner][2 * k + 1] += lam[r] * gy;
  });
  sys.links.forEach((l, n) => {
    for (const k of l.ks) {
      const f = [pinAcc[n][2 * k], pinAcc[n][2 * k + 1]];
      out.pin[`${l.id}@${sys.ids[k]}`] = f;
      if (sys.fixed[k]) {
        const g0 = out.ground[sys.ids[k]] || [0, 0];
        out.ground[sys.ids[k]] = [g0[0] + f[0], g0[1] + f[1]];
      }
    }
  });
  out.gear = {};
  for (const c of sys.cons) {
    if (c.type !== 'gear') continue;
    // torque transmitted to gear A's link = −λ·∂φ/∂θ_A
    out.gear[c.gid] = -lam[c.row] * c.terms[0].coef * sys.Lc * sys.Lc;
  }
  for (const c of sys.cons) {
    if (c.type !== 'online') continue;
    const ux = P[2 * c.b] - P[2 * c.a], uy = P[2 * c.b + 1] - P[2 * c.a + 1];
    const L = Math.hypot(ux, uy);
    // force the rail exerts on the slider point = −λ ∇_p φ ; magnitude along the rail normal
    out.slider[c.sid] = -lam[c.row] * L;
    // the reaction on the guide body (a slotted link), applied where the slider point touches it
    if (c.owner >= 0) out.contact.push({ owner: sys.links[c.owner].id, k: c.p, F: [lam[c.row] * -(P[2 * c.b + 1] - P[2 * c.a + 1]), lam[c.row] * (P[2 * c.b] - P[2 * c.a])] });
  }
  Object.assign(out, energies(sys, P, V));
  return out;
}

// ---------------------------------------------------------------- forward dynamics
export function runDynamics(sys, { tEnd = 1, steps = 200, substeps = 4, P0 = null, V0 = null, baum = 20 } = {}) {
  const frames = [];
  resetGears(sys);
  let P = Float64Array.from(P0 || sys.P0);
  const r0 = solvePosition(sys, P, 0);
  if (!r0.ok) return { frames, status: { ok: false, message: 'The mechanism cannot be assembled in its start position.' } };
  let V = V0 ? Float64Array.from(V0) : velocity(sys, P, 0);
  const M = massMatrix(sys);
  const n = sys.nv, m = sys.m;
  let mdiag = 0;
  for (let i = 0; i < n; i++) mdiag = Math.max(mdiag, M[i][i]);
  if (mdiag === 0) return { frames, status: { ok: false, message: 'Forward dynamics needs mass: give the links a material or mass first.' } };
  const regM = 1e-9 * mdiag;

  const accel = (P, V, t) => {
    const J = jacobian(sys, P, t);
    let jn = 0;
    for (const row of J) { let s = 0; for (const v of row) s += v * v; jn = Math.max(jn, s); }
    const epsC = (1e-10 * mdiag) / Math.max(jn, 1e-30);
    const { Q } = appliedForces(sys, P, V, t);
    const Qv = gather(sys, Q), v = gather(sys, V);
    const phi = evalPhi(sys, P, t), phit = evalPhit(sys, P, t), gam = evalGamma(sys, P, V, t);
    const Aug = Array.from({ length: n + m }, () => new Float64Array(n + m));
    const b = new Float64Array(n + m);
    for (let i = 0; i < n; i++) { for (let k = 0; k < n; k++) Aug[i][k] = M[i][k]; Aug[i][i] += regM; b[i] = Qv[i]; }
    for (let r = 0; r < m; r++) {
      let phid = phit[r];
      for (let k = 0; k < n; k++) { Aug[n + r][k] = J[r][k]; Aug[k][n + r] = J[r][k]; phid += J[r][k] * v[k]; }
      Aug[n + r][n + r] = -epsC;
      b[n + r] = gam[r] - 2 * baum * phid - baum * baum * phi[r];
    }
    const x = luSolve(Aug, b);
    if (!x) return null;
    return scatter(sys, x.subarray(0, n));
  };

  const dtF = tEnd / steps, h = dtF / substeps;
  let t = 0;
  let A = accel(P, V, 0);
  if (!A) return { frames, status: { ok: false, message: 'The dynamic equations are singular (a moving point has no mass and no constraint).' } };
  frames.push({ t: 0, P: Float64Array.from(P), V: Float64Array.from(V), A, cond: 1 });
  const tmpP = new Float64Array(P.length), tmpV = new Float64Array(P.length);
  for (let s = 1; s <= steps; s++) {
    for (let q = 0; q < substeps; q++) {
      // RK4
      const k1v = A, k1p = V;
      for (let i = 0; i < P.length; i++) { tmpP[i] = P[i] + 0.5 * h * k1p[i]; tmpV[i] = V[i] + 0.5 * h * k1v[i]; }
      const k2p = Float64Array.from(tmpV), k2v = accel(tmpP, tmpV, t + 0.5 * h);
      if (!k2v) return { frames, status: { ok: false, message: `Integration failed at t = ${t.toFixed(4)} s.` } };
      for (let i = 0; i < P.length; i++) { tmpP[i] = P[i] + 0.5 * h * k2p[i]; tmpV[i] = V[i] + 0.5 * h * k2v[i]; }
      const k3p = Float64Array.from(tmpV), k3v = accel(tmpP, tmpV, t + 0.5 * h);
      if (!k3v) return { frames, status: { ok: false, message: `Integration failed at t = ${t.toFixed(4)} s.` } };
      for (let i = 0; i < P.length; i++) { tmpP[i] = P[i] + h * k3p[i]; tmpV[i] = V[i] + h * k3v[i]; }
      const k4p = Float64Array.from(tmpV), k4v = accel(tmpP, tmpV, t + h);
      if (!k4v) return { frames, status: { ok: false, message: `Integration failed at t = ${t.toFixed(4)} s.` } };
      for (let i = 0; i < P.length; i++) {
        P[i] += (h / 6) * (k1p[i] + 2 * k2p[i] + 2 * k3p[i] + k4p[i]);
        V[i] += (h / 6) * (k1v[i] + 2 * k2v[i] + 2 * k3v[i] + k4v[i]);
      }
      t += h;
      // project back onto the constraint manifold
      const rp = solvePosition(sys, P, t, 20, 1e-12);
      if (!rp.ok) return { frames, status: { ok: false, message: `The simulation lost the constraints at t = ${t.toFixed(4)} s.` } };
      rebaseGears(sys, P);
      const J = jacobian(sys, P, t);
      const vv = gather(sys, V), phit = evalPhit(sys, P, t);
      const res = new Float64Array(m);
      for (let r = 0; r < m; r++) { let s = phit[r]; for (let k = 0; k < n; k++) s += J[r][k] * vv[k]; res[r] = s; }
      const corr = minNorm(J, res, n);
      for (let k = 0; k < n; k++) vv[k] -= corr[k];
      V = scatter(sys, vv);
      A = accel(P, V, t);
      if (!A) return { frames, status: { ok: false, message: `Integration failed at t = ${t.toFixed(4)} s.` } };
      for (let i = 0; i < P.length; i++) if (!isFinite(P[i])) return { frames, status: { ok: false, message: 'The simulation diverged.' } };
    }
    frames.push({ t: s * dtF, P: Float64Array.from(P), V: Float64Array.from(V), A: Float64Array.from(A), cond: 1 });
  }
  return { frames, status: { ok: true, message: '' } };
}

// ---------------------------------------------------------------- engineering helpers
export const MATERIALS = [
  { id: 'steel', name: 'Steel AISI 1020', rho: 7870, E: 205e9, Sy: 350e6 },
  { id: 'ss304', name: 'Stainless 304', rho: 8000, E: 193e9, Sy: 215e6 },
  { id: 'al6061', name: 'Aluminium 6061-T6', rho: 2700, E: 69e9, Sy: 276e6 },
  { id: 'brass', name: 'Brass C360', rho: 8500, E: 97e9, Sy: 310e6 },
  { id: 'pla', name: 'PLA (3D printed)', rho: 1240, E: 3.5e9, Sy: 50e6 },
  { id: 'abs', name: 'ABS (3D printed)', rho: 1050, E: 2.2e9, Sy: 40e6 },
  { id: 'acrylic', name: 'Acrylic (PMMA)', rho: 1180, E: 3.0e9, Sy: 65e6 },
];

// Mass properties of a link from its points, cross-section and material.
export function linkMassProps(points, width, thick, rho) {
  if (points.length === 2) {
    const [a, b] = points, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const m = rho * L * width * thick;
    return { m, IG: (m * (L * L + width * width)) / 12, cg: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], area: L * width };
  }
  // plate: convex hull grown by half the width
  const hull = convexHull(points);
  const r = width / 2, poly = [];
  const N = hull.length;
  for (let i = 0; i < N; i++) {
    const p = hull[i], prev = hull[(i - 1 + N) % N], next = hull[(i + 1) % N];
    const a0 = Math.atan2(p[1] - prev[1], p[0] - prev[0]) - Math.PI / 2, a1 = Math.atan2(next[1] - p[1], next[0] - p[0]) - Math.PI / 2;
    let da = a1 - a0; while (da < 0) da += 2 * Math.PI;
    for (let s = 0; s <= 6; s++) { const an = a0 + (da * s) / 6; poly.push([p[0] + r * Math.cos(an), p[1] + r * Math.sin(an)]); }
  }
  let A = 0, cx = 0, cy = 0, Iz = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
    const cr = x0 * y1 - x1 * y0;
    A += cr / 2; cx += ((x0 + x1) * cr) / 6; cy += ((y0 + y1) * cr) / 6;
    Iz += (cr * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1)) / 12;
  }
  cx /= A; cy /= A;
  const IzG = Math.abs(Iz) - Math.abs(A) * (cx * cx + cy * cy);
  const m = rho * Math.abs(A) * thick;
  return { m, IG: rho * thick * IzG, cg: [cx, cy], area: Math.abs(A) };
}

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

// Section loads along a two-point link at one frame: returns max |axial|, max |bending moment|.
// Treats the link as a uniform bar of mass per length μ under inertia and gravity, loaded by its end pin forces.
export function barSectionLoads(Fi, ri, rj, ai, aj, mu, g, nSec = 24, pointLoads = []) {
  const dx = rj[0] - ri[0], dy = rj[1] - ri[1], L = Math.hypot(dx, dy);
  const u = [dx / L, dy / L], nrm = [-u[1], u[0]];
  let maxN = 0, maxM = 0, Nend = 0;
  for (let s = 0; s <= nSec; s++) {
    const x = (L * s) / nSec;
    // resultant of loads on segment [0,x]: pin force at i + ∫ μ (g − a(ξ)) dξ
    let Fx = Fi[0], Fy = Fi[1], Mz = 0;
    // moment about section of the pin force at i: r = (ri − rs) = −x u
    Mz += -x * (u[0] * Fi[1] - u[1] * Fi[0]);
    const nq = 8;
    for (let q = 0; q < nq; q++) {
      const xi = (x * (q + 0.5)) / nq, w = x / nq;
      const f = xi / L;
      const ax = ai[0] + f * (aj[0] - ai[0]), ay = ai[1] + f * (aj[1] - ai[1]);
      const qx = mu * (-ax) * w, qy = mu * (-g - ay) * w;
      Fx += qx; Fy += qy;
      const arm = -(x - xi);
      Mz += arm * (u[0] * qy - u[1] * qx);
    }
    for (const pl of pointLoads) {
      if (pl.x >= x) continue;
      Fx += pl.F[0]; Fy += pl.F[1];
      Mz += -(x - pl.x) * (u[0] * pl.F[1] - u[1] * pl.F[0]);
    }
    // internal axial force (tension +) at the section = −(resultant on the left part)·u
    const N = -(Fx * u[0] + Fy * u[1]);
    if (Math.abs(N) > Math.abs(maxN)) maxN = N;
    maxM = Math.max(maxM, Math.abs(Mz));
    if (s === nSec) Nend = N;
  }
  return { N: maxN, M: maxM, L, nrm, Nend };
}

// Freudenstein: K1 cos θ4 − K2 cos θ2 + K3 = cos(θ2 − θ4), K1=d/a, K2=d/c, K3=(a²−b²+c²+d²)/(2ac)
export function freudenstein3(pairs, d) {
  const A = pairs.map(([t2, t4]) => [Math.cos(t4), -Math.cos(t2), 1]);
  const b = pairs.map(([t2, t4]) => Math.cos(t2 - t4));
  const K = luSolve(A, Float64Array.from(b));
  if (!K) return null;
  const [K1, K2, K3] = K;
  const a = d / K1, c = d / K2;
  const b2 = a * a + c * c + d * d - 2 * a * c * K3;
  if (!(b2 > 0)) return null;
  return { a, b: Math.sqrt(b2), c, d, K: [K1, K2, K3] };
}

// Closed-form four-bar output angle (open/crossed) for checking and synthesis.
export function fourBarTheta4(a, b, c, d, t2, open = true) {
  const K1 = d / a, K2 = d / c, K3 = (a * a - b * b + c * c + d * d) / (2 * a * c);
  const A = Math.cos(t2) - K1 - K2 * Math.cos(t2) + K3;
  const B = -2 * Math.sin(t2);
  const C = K1 - (K2 + 1) * Math.cos(t2) + K3;
  const disc = B * B - 4 * A * C;
  if (disc < 0) return NaN;
  const s = open ? -1 : 1;
  return 2 * Math.atan2(-B + s * Math.sqrt(disc), 2 * A);
}

export function grashof(lengths) {
  const s = [...lengths].sort((x, y) => x - y);
  const [S, P, Q, L] = s;
  const v = S + L - (P + Q);
  return { S, L, P, Q, value: v, type: Math.abs(v) < 1e-9 * L ? 'change-point' : v < 0 ? 'Grashof' : 'non-Grashof' };
}

// Crank-rocker synthesis for a rocker swing ψ and time ratio Q, choosing the crank pivot that
// maximises the minimum transmission angle. Rocker pivot at origin, rocker length c.
export function synthCrankRocker(c, psi, Q, phi1 = Math.PI / 2 + 0.3) {
  const alpha = (Math.PI * (Q - 1)) / (Q + 1);
  const B1 = [c * Math.cos(phi1), c * Math.sin(phi1)], B2 = [c * Math.cos(phi1 - psi), c * Math.sin(phi1 - psi)];
  let best = null;
  for (let s = 1; s < 180; s++) {
    // O2 on the locus where angle B1-O2-B2 equals alpha (or, for Q=1, on the line B1B2)
    const beta = (s / 180) * Math.PI;
    let O2;
    const mx = (B1[0] + B2[0]) / 2, my = (B1[1] + B2[1]) / 2;
    const ch = Math.hypot(B2[0] - B1[0], B2[1] - B1[1]);
    const ux = (B2[0] - B1[0]) / ch, uy = (B2[1] - B1[1]) / ch;
    if (alpha < 1e-6) {
      // Q = 1: crank pivot on the extension of B2B1 beyond B1
      const dist = c * (0.5 + 3 * (s / 180));
      O2 = [B1[0] - ux * dist, B1[1] - uy * dist];
    } else {
      const R = ch / (2 * Math.sin(alpha));
      const h = Math.sqrt(Math.max(0, R * R - (ch / 2) ** 2));
      const nx = -uy, ny = ux;
      const cxx = mx + nx * h, cyy = my + ny * h; // circle centre on the side away from O4 chosen below
      const cx2 = mx - nx * h, cy2 = my - ny * h;
      const useFirst = Math.hypot(cxx, cyy) > Math.hypot(cx2, cy2);
      const cx = useFirst ? cxx : cx2, cy = useFirst ? cyy : cy2;
      const a0 = Math.atan2(B1[1] - cy, B1[0] - cx), a1 = Math.atan2(B2[1] - cy, B2[0] - cx);
      let span = a1 - a0; while (span <= 0) span += 2 * Math.PI;
      const ang = a1 + (2 * Math.PI - span) * (s / 180);
      O2 = [cx + R * Math.cos(ang), cy + R * Math.sin(ang)];
    }
    const r1 = Math.hypot(B1[0] - O2[0], B1[1] - O2[1]), r2 = Math.hypot(B2[0] - O2[0], B2[1] - O2[1]);
    const a = Math.abs(r1 - r2) / 2, b = (r1 + r2) / 2, d = Math.hypot(O2[0], O2[1]);
    if (a < 1e-6 || b < 1e-6) continue;
    const gr = grashof([a, b, c, d]);
    if (gr.type !== 'Grashof' || a !== gr.S) continue;
    const mu1 = Math.acos(Math.max(-1, Math.min(1, (b * b + c * c - (d - a) ** 2) / (2 * b * c))));
    const mu2 = Math.acos(Math.max(-1, Math.min(1, (b * b + c * c - (d + a) ** 2) / (2 * b * c))));
    const muMin = Math.min(mu1, Math.PI - mu1, mu2, Math.PI - mu2);
    if (!best || muMin > best.muMin) best = { a, b, c, d, O2, O4: [0, 0], muMin, B1, B2, longest: r1 > r2 ? 1 : 2 };
  }
  return best;
}

// Constraint residual (normalised) at a pose: used by the test campaign.
export function residual(sys, P, t) { return phiNorm(sys, evalPhi(sys, P, t)); }
