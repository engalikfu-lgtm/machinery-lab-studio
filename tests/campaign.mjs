// 100-mechanism validation campaign. Run: node tests/campaign.mjs
// Every mechanism gets generic physics checks; families with a closed form also get an exact check.
import * as E from '../app/engine.js';
import { LIBRARY, LEARN } from '../app/library.js';

let seed = 20261208;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const U = (a, b) => a + (b - a) * rnd();
const deg = Math.PI / 180;
const results = [];
const lockups = [];

// ---------------------------------------------------------------- builders
function M(name) { return { name, points: [], links: [], sliders: [], motors: [], gears: [], springs: [], forces: [], torques: [], gravity: { on: true, g: 9.81 } }; }
function pt(m, x, y, fixed = false, extra = {}) { const id = 'p' + (m.points.length + 1); m.points.push({ id, x, y, fixed, ...extra }); return id; }
function link(m, pts, w = 0.01, t = 0.005, rho = 7870) {
  const id = 'l' + (m.links.length + 1);
  const P = pts.map((q) => m.points.find((p) => p.id === q)).map((p) => [p.x, p.y]);
  m.links.push({ id, points: pts, mass: E.linkMassProps(P, w, t, rho) });
  return id;
}
function motor(m, a, b, l, law) { const id = 'm' + (m.motors.length + 1); m.motors.push({ id, kind: 'rotary', a, b, link: l, law }); return id; }
function cyl(m, a, b, law) { const id = 'm' + (m.motors.length + 1); m.motors.push({ id, kind: 'linear', a, b, law }); return id; }
function circ(A, ra, B, rb, up = true) {
  const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy);
  const a = (ra * ra - rb * rb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, ra * ra - a * a));
  const mx = A[0] + (a * dx) / d, my = A[1] + (a * dy) / d;
  const s1 = [mx - (h * dy) / d, my + (h * dx) / d], s2 = [mx + (h * dy) / d, my - (h * dx) / d];
  return up ? (s1[1] > s2[1] ? s1 : s2) : (s1[1] > s2[1] ? s2 : s1);
}

// ---------------------------------------------------------------- generic verification
function verify(name, family, m, opts) {
  const r = verifyOnce(name, family, m, opts);
  const numeric = (n) => /finite difference|power balance/.test(n);
  if (!r.ok && r.notes.every(numeric) && !opts.forward) {
    // central differences carry O(dt²) error: refine 4× and accept if the error has converged below tolerance
    results.pop();
    const r2 = verifyOnce(name, family, m, { ...opts, steps: (opts.steps || 720) * 4 });
    r2.refined = true;
    if (r2.ok) r2.metric += ' (after 4× time refinement)';
    return r2;
  }
  return r;
}
function verifyOnce(name, family, m, { tEnd, steps = 720, expectDOF = null, exact = null, forward = false, fwdCheck = null }) {
  const r = { name, family, ok: true, notes: [] };
  const fail = (msg) => { r.ok = false; r.notes.push(msg); };
  try {
    if (forward) {
      const sys = E.compile(m, { forward: true });
      const run = E.runDynamics(sys, { tEnd, steps, substeps: 4 });
      if (!run.status.ok) fail('forward run: ' + run.status.message);
      else {
        const res = residualAlong(sys, run.frames);
        if (res > 1e-9) fail(`constraint residual ${res.toExponential(1)}`);
        if (fwdCheck) { const msg = fwdCheck(sys, run.frames); if (msg !== true) fail(msg); }
        r.metric = `residual ${res.toExponential(1)}`;
      }
      results.push(r);
      return r;
    }
    const sys = E.compile(m);
    const d = E.dofInfo(sys);
    if (expectDOF !== null && d.mechDOF !== expectDOF) fail(`DOF ${d.mechDOF}, expected ${expectDOF}`);
    if (d.freeDOF !== 0) fail(`not fully driven (free DOF ${d.freeDOF})`);
    const run = E.runKinematics(sys, { tEnd, steps });
    if (!run.status.ok) { fail(run.status.message); results.push(r); return r; }
    const fr = run.frames, dt = fr[1].t - fr[0].t;
    // 1. constraints satisfied
    const res = residualAlong(sys, fr);
    if (res > 1e-9) fail(`constraint residual ${res.toExponential(1)}`);
    // 2. velocity and acceleration agree with finite differences of position / velocity
    let ev = 0, ea = 0, vmax = 1e-12, amax = 1e-12;
    for (const f of fr) for (let i = 0; i < f.V.length; i++) { vmax = Math.max(vmax, Math.abs(f.V[i])); amax = Math.max(amax, Math.abs(f.A[i])); }
    for (let k = 1; k < fr.length - 1; k++) for (let i = 0; i < fr[k].P.length; i++) {
      ev = Math.max(ev, Math.abs((fr[k + 1].P[i] - fr[k - 1].P[i]) / (2 * dt) - fr[k].V[i]));
      ea = Math.max(ea, Math.abs((fr[k + 1].V[i] - fr[k - 1].V[i]) / (2 * dt) - fr[k].A[i]));
    }
    if (ev / vmax > 2e-3) fail(`velocity vs finite difference ${(ev / vmax).toExponential(1)}`);
    if (ea / amax > 5e-3) fail(`acceleration vs finite difference ${(ea / amax).toExponential(1)}`);
    // 3. inverse dynamics: drive power + applied forces = d(KE+PE)/dt
    const dyn = fr.map((f) => E.frameDynamics(sys, f));
    let pe = 0, psc = 1e-12;
    const extP = (f) => sys.forces.reduce((s, q) => s + q.fx * f.V[2 * q.k] + q.fy * f.V[2 * q.k + 1], 0);
    for (let k = 1; k < fr.length - 1; k++) {
      const E1 = dyn[k + 1].KE + dyn[k + 1].PEg + dyn[k + 1].PEs, E0 = dyn[k - 1].KE + dyn[k - 1].PEg + dyn[k - 1].PEs;
      const dE = (E1 - E0) / (2 * dt);
      const Pin = Object.values(dyn[k].power).reduce((s, v) => s + v, 0) + extP(fr[k]);
      pe = Math.max(pe, Math.abs(Pin - dE)); psc = Math.max(psc, Math.abs(dE), Math.abs(Pin));
    }
    if (pe / psc > 3e-3) fail(`power balance ${(pe / psc).toExponential(1)}`);
    // 4. Newton: Σ joint forces + weight = m·a_G on every link
    let nf = 0, nsc = 1e-12;
    for (let k = 0; k < fr.length; k += 29) for (const l of sys.links) {
      const kin = E.linkKinematics(l, fr[k].P, fr[k].V, fr[k].A);
      let Fx = 0, Fy = -l.mass * sys.g;
      for (const q of l.ks) { const F = dyn[k].pin[`${l.id}@${sys.ids[q]}`]; Fx += F[0]; Fy += F[1]; nsc = Math.max(nsc, Math.hypot(...F)); }
      for (const c of dyn[k].contact) if (c.owner === l.id) { Fx += c.F[0]; Fy += c.F[1]; }
      nf = Math.max(nf, Math.hypot(Fx - l.mass * kin.aG[0], Fy - l.mass * kin.aG[1]));
    }
    if (nf / Math.max(nsc, 1e-9) > 1e-6) fail(`Newton ΣF ${(nf / nsc).toExponential(1)}`);
    // 5. family-specific exact check
    let ex = null;
    if (exact) { ex = exact(sys, fr); if (ex.err > ex.tol) fail(`${ex.what} error ${ex.err.toExponential(1)} (tol ${ex.tol.toExponential(0)})`); }
    r.metric = `res ${res.toExponential(0)} · FDv ${(ev / vmax).toExponential(0)} · power ${(pe / psc).toExponential(0)}${ex ? ` · ${ex.what} ${ex.err.toExponential(0)}` : ''}`;
  } catch (e) { fail('exception: ' + e.message); }
  results.push(r);
  return r;
}
const K = (sys, id) => sys.idx.get(id);
// gear constraints track angles incrementally, so replay them frame by frame
function residualAlong(sys, fr) { E.resetGears(sys); let res = 0; for (const f of fr) { res = Math.max(res, E.residual(sys, f.P, f.t)); E.rebaseGears(sys, f.P); } return res; }
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));

// ---------------------------------------------------------------- A/B. four-bars (crank-rocker and drag-link)
function fourBar(kind, i) {
  let a, b, c, d;
  for (;;) {
    const L = [U(0.02, 0.15), U(0.02, 0.15), U(0.02, 0.15), U(0.02, 0.15)].sort((x, y) => x - y);
    if (L[0] + L[3] > L[1] + L[2] - 0.004 || L[0] < 0.015) continue;
    if (kind === 'crank-rocker') { a = L[0]; [b, c, d] = [L[1 + (i % 3)], L[1 + ((i + 1) % 3)], L[1 + ((i + 2) % 3)]]; }
    else { d = L[0]; [a, b, c] = [L[1 + (i % 3)], L[1 + ((i + 1) % 3)], L[1 + ((i + 2) % 3)]]; }
    break;
  }
  const t0 = U(0, 2 * Math.PI), w = U(2, 20) * (rnd() < 0.5 ? -1 : 1), open = rnd() < 0.5;
  const t4 = E.fourBarTheta4(a, b, c, d, t0, open);
  if (!isFinite(t4)) return fourBar(kind, i);
  const m = M(`${kind} #${i + 1}`);
  const O2 = pt(m, 0, 0, true), O4 = pt(m, d, 0, true), A = pt(m, a * Math.cos(t0), a * Math.sin(t0)), B = pt(m, d + c * Math.cos(t4), c * Math.sin(t4));
  const C = pt(m, (m.points[2].x + m.points[3].x) / 2 + U(-0.03, 0.03), (m.points[2].y + m.points[3].y) / 2 + U(-0.03, 0.03), false, rnd() < 0.3 ? { mass: U(0.05, 1) } : {});
  const cr = link(m, [O2, A]); link(m, [A, B, C]); link(m, [O4, B]);
  motor(m, O2, A, cr, { type: 'speed', rate: w });
  if (rnd() < 0.3) m.forces.push({ id: 'f1', point: C, fx: U(-20, 20), fy: U(-20, 20) });
  verify(m.name, kind, m, {
    tEnd: (2 * Math.PI) / Math.abs(w), expectDOF: 1,
    exact: (sys, fr) => {
      let err = 0;
      for (const f of fr) { const th = t0 + w * f.t, kB = K(sys, B); err = Math.max(err, Math.abs(wrap(Math.atan2(f.P[2 * kB + 1], f.P[2 * kB] - d) - E.fourBarTheta4(a, b, c, d, th, open)))); }
      return { what: 'θ4 vs Freudenstein', err, tol: 1e-8 };
    },
  });
}
for (let i = 0; i < 20; i++) fourBar('crank-rocker', i);
for (let i = 0; i < 5; i++) fourBar('drag-link', i);

// ---------------------------------------------------------------- C. offset slider-cranks
for (let i = 0; i < 12; i++) {
  const r = U(0.02, 0.08), l = U(r * 2.5, r * 6), e = U(-0.6, 0.6) * (l - r), t0 = U(0, 2 * Math.PI), w = U(5, 80);
  const X = (th) => r * Math.cos(th) + Math.sqrt(l * l - (r * Math.sin(th) - e) ** 2);
  const m = M(`offset slider-crank #${i + 1}`);
  const O = pt(m, 0, 0, true), A = pt(m, r * Math.cos(t0), r * Math.sin(t0)), B = pt(m, X(t0), e, false, { mass: U(0.1, 2) });
  const R1 = pt(m, -l, e, true), R2 = pt(m, 2 * l, e, true);
  const cr = link(m, [O, A]); link(m, [A, B]);
  m.sliders.push({ id: 's1', point: B, a: R1, b: R2 });
  motor(m, O, A, cr, { type: 'speed', rate: w });
  verify(m.name, 'slider-crank', m, {
    tEnd: (2 * Math.PI) / w, expectDOF: 1,
    exact: (sys, fr) => { let err = 0; for (const f of fr) err = Math.max(err, Math.abs(f.P[2 * K(sys, B)] - X(t0 + w * f.t))); return { what: 'piston x', err, tol: 1e-10 }; },
  });
}

// ---------------------------------------------------------------- D. inverted slider-cranks (crank-shaper)
for (let i = 0; i < 8; i++) {
  const r = U(0.02, 0.05), h = U(r * 1.5, r * 4), t0 = U(0, 2 * Math.PI), w = U(2, 20), Lr = h + r + U(0.02, 0.08);
  const m = M(`crank-shaper #${i + 1}`);
  const O2 = pt(m, 0, 0, true), O4 = pt(m, 0, -h, true);
  const Ap = [r * Math.cos(t0), r * Math.sin(t0)], L = Math.hypot(Ap[0], Ap[1] + h);
  const A = pt(m, ...Ap), Bq = pt(m, (Lr * Ap[0]) / L, -h + (Lr * (Ap[1] + h)) / L);
  const cr = link(m, [O2, A]); link(m, [O4, Bq]);
  m.sliders.push({ id: 's1', point: A, a: O4, b: Bq });
  motor(m, O2, A, cr, { type: 'speed', rate: w });
  verify(m.name, 'inverted slider-crank', m, {
    tEnd: (2 * Math.PI) / w, expectDOF: 1,
    exact: (sys, fr) => {
      let err = 0;
      for (const f of fr) { const th = t0 + w * f.t, kB = K(sys, Bq); const want = Math.atan2(r * Math.sin(th) + h, r * Math.cos(th)); err = Math.max(err, Math.abs(wrap(Math.atan2(f.P[2 * kB + 1] + h, f.P[2 * kB]) - want))); }
      return { what: 'rocker angle', err, tol: 1e-9 };
    },
  });
}

// ---------------------------------------------------------------- E. elliptical trammels (double slider)
for (let i = 0; i < 5; i++) {
  const L = U(0.05, 0.15), ext = U(0.02, 0.08), t0 = U(10, 80) * deg, amp = U(10, 25) * deg;
  const m = M(`elliptical trammel #${i + 1}`);
  const Ap = [L * Math.cos(t0), 0], Bp = [0, L * Math.sin(t0)];
  const A = pt(m, ...Ap), Bq = pt(m, ...Bp), Pq = pt(m, Bp[0] - (ext * Ap[0]) / L, Bp[1] + (ext * Bp[1]) / L);
  const X1 = pt(m, -0.3, 0, true), X2 = pt(m, 0.3, 0, true), Y1 = pt(m, 0, -0.3, true), Y2 = pt(m, 0, 0.3, true);
  const lk = link(m, [Bq, A, Pq]);
  m.sliders.push({ id: 's1', point: A, a: X1, b: X2 }, { id: 's2', point: Bq, a: Y1, b: Y2 });
  motor(m, Bq, A, lk, { type: 'oscillate', amp, freq: U(0.5, 3) });
  verify(m.name, 'double slider', m, {
    tEnd: 1 / m.motors[0].law.freq, expectDOF: 1,
    exact: (sys, fr) => {
      // P lies beyond B on line AB: |PA| = L + ext along AB → x²/ext² + y²/(L+ext)² = 1
      let err = 0;
      for (const f of fr) { const k = K(sys, Pq), x = f.P[2 * k], y = f.P[2 * k + 1]; err = Math.max(err, Math.abs((x * x) / (ext * ext) + (y * y) / ((L + ext) ** 2) - 1)); }
      return { what: 'ellipse equation', err, tol: 1e-8 };
    },
  });
}

// ---------------------------------------------------------------- F. gear trains: simple, compound, planetary
for (let i = 0; i < 5; i++) {
  const N1 = 12 + Math.floor(rnd() * 40), N2 = 12 + Math.floor(rnd() * 60), w = U(2, 30), kind = ['external', 'internal', 'belt'][i % 3];
  const m = M(`gear pair ${N1}:${N2} ${kind} #${i + 1}`);
  const A0 = pt(m, 0, 0, true), A1 = pt(m, 0.02, 0.01), B0 = pt(m, 0.08, 0, true), B1 = pt(m, 0.08, 0.03);
  const la = link(m, [A0, A1]), lb = link(m, [B0, B1]);
  m.links[1].mass.cg = [0.085, 0.01]; // unbalanced output
  m.gears.push({ id: 'g1', kind, linkA: la, linkB: lb, NA: N1, NB: N2 });
  motor(m, A0, A1, la, { type: 'oscillate', amp: U(1, 6), freq: U(0.3, 2) });
  const ratio = kind === 'external' ? -N1 / N2 : N1 / N2;
  verify(m.name, 'gear train', m, {
    tEnd: 1 / m.motors[0].law.freq, expectDOF: 1,
    exact: (sys, fr) => { let err = 0; for (const f of fr) { const wa = E.linkKinematics(sys.links[0], f.P, f.V).omega, wb = E.linkKinematics(sys.links[1], f.P, f.V).omega; err = Math.max(err, Math.abs(wb - ratio * wa) / (Math.abs(wa) + 1)); } return { what: 'speed ratio', err, tol: 1e-8 }; },
  });
}
for (let i = 0; i < 3; i++) {
  // compound train: A drives B; C on the same shaft as B drives D
  const NA = 12 + Math.floor(rnd() * 20), NB = 30 + Math.floor(rnd() * 40), NC = 12 + Math.floor(rnd() * 20), ND = 30 + Math.floor(rnd() * 40);
  const m = M(`compound train ${NA}:${NB}/${NC}:${ND}`);
  const A0 = pt(m, 0, 0, true), A1 = pt(m, 0.02, 0), B0 = pt(m, 0.06, 0, true), B1 = pt(m, 0.06, 0.03), D0 = pt(m, 0.06, 0.08, true), D1 = pt(m, 0.09, 0.08);
  const la = link(m, [A0, A1]), lb = link(m, [B0, B1]), ld = link(m, [D0, D1]);
  m.gears.push({ id: 'g1', kind: 'external', linkA: la, linkB: lb, NA, NB }, { id: 'g2', kind: 'external', linkA: lb, linkB: ld, NA: NC, NB: ND });
  motor(m, A0, A1, la, { type: 'speed', rate: U(5, 40) });
  const ratio = (NA / NB) * (NC / ND);
  verify(m.name, 'gear train', m, {
    tEnd: 1, expectDOF: 1,
    exact: (sys, fr) => { let err = 0; for (const f of fr) { const wa = E.linkKinematics(sys.links[0], f.P, f.V).omega, wd = E.linkKinematics(sys.links[2], f.P, f.V).omega; err = Math.max(err, Math.abs(wd - ratio * wa) / Math.abs(wa)); } return { what: 'train value', err, tol: 1e-8 }; },
  });
}
for (let i = 0; i < 4; i++) {
  const Ns = 12 + Math.floor(rnd() * 20), Np = 12 + Math.floor(rnd() * 20), Nr = Ns + 2 * Np, w = U(5, 30);
  const m = M(`planetary S${Ns} P${Np} R${Nr}`);
  const S0 = pt(m, 0, 0, true), S1 = pt(m, 0.01, 0.005), C1 = pt(m, 0.04, 0.01), P1 = pt(m, 0.05, 0.02);
  const sun = link(m, [S0, S1]), car = link(m, [S0, C1]), pl = link(m, [C1, P1]);
  m.gears.push({ id: 'g1', kind: 'external', linkA: sun, linkB: pl, carrier: car, NA: Ns, NB: Np }, { id: 'g2', kind: 'internal', linkA: pl, linkB: null, carrier: car, NA: Np, NB: Nr });
  motor(m, S0, S1, sun, { type: 'speed', rate: w });
  verify(m.name, 'planetary', m, {
    tEnd: 1, expectDOF: 1,
    exact: (sys, fr) => { let err = 0; for (const f of fr) err = Math.max(err, Math.abs(E.linkKinematics(sys.links[1], f.P, f.V).omega - (w * Ns) / (Ns + Nr)) / w); return { what: 'carrier speed', err, tol: 1e-8 }; },
  });
}

// ---------------------------------------------------------------- G. Watt-II six-bars (two four-bars in series)
for (let i = 0; i < 6; i++) {
  const a = U(0.02, 0.03), b = U(0.08, 0.1), c = U(0.06, 0.08), d = U(0.08, 0.1);
  const t0 = U(0, 2 * Math.PI), w = U(2, 10);
  const th4 = (t) => E.fourBarTheta4(a, b, c, d, t, true);
  const phi = U(-1, 1), e = U(0.03, 0.045), f2 = U(0.07, 0.09), g2 = U(0.05, 0.07), h2 = U(0.08, 0.1);
  // second loop: input link O4–E at angle θ4 + phi, ground O4–O6 along x with length h2
  const t6 = (t) => { const tin = th4(t) + phi; return E.fourBarTheta4(e, f2, g2, h2, tin, true); };
  const T0 = th4(t0), T6 = t6(t0);
  if (!isFinite(T0) || !isFinite(T6)) { i--; continue; }
  const m = M(`Watt-II six-bar #${i + 1}`);
  const O2 = pt(m, 0, 0, true), O4 = pt(m, d, 0, true), O6 = pt(m, d + h2, 0, true);
  const A = pt(m, a * Math.cos(t0), a * Math.sin(t0)), B = pt(m, d + c * Math.cos(T0), c * Math.sin(T0));
  const Ep = pt(m, d + e * Math.cos(T0 + phi), e * Math.sin(T0 + phi)), F = pt(m, d + h2 + g2 * Math.cos(T6), g2 * Math.sin(T6));
  const cr = link(m, [O2, A]); link(m, [A, B]); link(m, [O4, B, Ep]); link(m, [Ep, F]); link(m, [O6, F]);
  motor(m, O2, A, cr, { type: 'speed', rate: w });
  // check that the second loop never locks over the cycle before testing
  let okLoop = true;
  for (let q = 0; q < 360; q++) if (!isFinite(t6(t0 + q * deg))) okLoop = false;
  if (!okLoop) { i--; m.points.length = 0; continue; }
  verify(m.name, 'six-bar', m, {
    tEnd: (2 * Math.PI) / w, expectDOF: 1,
    exact: (sys, fr) => { let err = 0; for (const f of fr) { const kF = K(sys, F); err = Math.max(err, Math.abs(wrap(Math.atan2(f.P[2 * kF + 1], f.P[2 * kF] - d - h2) - t6(t0 + w * f.t)))); } return { what: 'output θ6 (chained closed form)', err, tol: 1e-8 }; },
  });
}

// ---------------------------------------------------------------- H. Stephenson-III six-bars (generic checks, oscillating input)
for (let i = 0; i < 4; i++) {
  const m = M(`Stephenson-III six-bar #${i + 1}`);
  const O2 = pt(m, 0, 0, true), O4 = pt(m, U(0.08, 0.1), 0, true), O6 = pt(m, U(0.02, 0.06), U(-0.09, -0.07), true);
  const A = pt(m, U(0.01, 0.02), U(0.015, 0.025)), B = pt(m, U(0.09, 0.11), U(0.05, 0.07)), C = pt(m, U(0.04, 0.06), U(0.06, 0.09));
  const D = pt(m, U(0.04, 0.06), U(-0.03, -0.01));
  const cr = link(m, [O2, A]); link(m, [A, B, C]); link(m, [O4, B]); link(m, [C, D]); link(m, [O6, D]);
  motor(m, O2, A, cr, { type: 'oscillate', amp: U(10, 20) * deg, freq: U(0.5, 2) });
  const pre = E.runKinematics(E.compile(m), { tEnd: 1 / m.motors[0].law.freq, steps: 720 });
  if (!pre.status.ok) {
    // a lock-up must happen at a singular (dead-centre) pose: check the conditioning just before it
    const last = pre.frames[pre.frames.length - 1];
    lockups.push({ name: m.name, t: pre.status.t, cond: last.cond, genuine: last.cond < 0.05 });
    i--; continue;
  }
  verify(m.name, 'six-bar', m, { tEnd: 1 / m.motors[0].law.freq, expectDOF: 1 });
}

// ---------------------------------------------------------------- I. five-bars with two motors (2 DOF)
for (let i = 0; i < 5; i++) {
  const s = U(0.04, 0.08), l1 = U(0.04, 0.06), l2 = U(0.07, 0.09);
  const t1 = U(60, 110) * deg, t2 = U(70, 120) * deg;
  const A1 = [l1 * Math.cos(t1), l1 * Math.sin(t1)], B1 = [s + l1 * Math.cos(t2), l1 * Math.sin(t2)];
  const Pp = circ(A1, l2, B1, l2, true);
  const m = M(`five-bar 2-DOF #${i + 1}`);
  const O1 = pt(m, 0, 0, true), O2 = pt(m, s, 0, true), A = pt(m, ...A1), Bq = pt(m, ...B1), Pq = pt(m, ...Pp, false, { mass: 0.2 });
  const la = link(m, [O1, A]), lb = link(m, [O2, Bq]); link(m, [A, Pq]); link(m, [Bq, Pq]);
  const w1 = U(0.5, 2), w2 = U(0.5, 2);
  motor(m, O1, A, la, { type: 'oscillate', amp: 0.25, freq: w1 }); motor(m, O2, Bq, lb, { type: 'oscillate', amp: -0.25, freq: w2 });
  verify(m.name, 'five-bar 2-DOF', m, {
    tEnd: 2, expectDOF: 2,
    exact: (sys, fr) => {
      let err = 0;
      for (const f of fr) {
        const a1 = t1 + 0.25 * Math.sin(2 * Math.PI * w1 * f.t), a2 = t2 - 0.25 * Math.sin(2 * Math.PI * w2 * f.t);
        const Aa = [l1 * Math.cos(a1), l1 * Math.sin(a1)], Bb = [s + l1 * Math.cos(a2), l1 * Math.sin(a2)];
        const c1 = circ(Aa, l2, Bb, l2, true), c2 = circ(Aa, l2, Bb, l2, false);
        const side = (q, A0, B0) => Math.sign((B0[0] - A0[0]) * (q[1] - A0[1]) - (B0[1] - A0[1]) * (q[0] - A0[0]));
        const want = side(c1, Aa, Bb) === side(Pp, A1, B1) ? c1 : c2; // same assembly branch as the start
        const k = K(sys, Pq); err = Math.max(err, Math.hypot(f.P[2 * k] - want[0], f.P[2 * k + 1] - want[1]));
      }
      return { what: 'end-effector position', err, tol: 1e-10 };
    },
  });
}

// ---------------------------------------------------------------- J. cylinder-driven booms
for (let i = 0; i < 5; i++) {
  const Lb = U(0.5, 2), m = M(`cylinder boom #${i + 1}`);
  const O = pt(m, 0, 0, true), G = pt(m, U(0.1, 0.3) * Lb, -U(0.2, 0.3) * Lb, true), R = pt(m, U(0.35, 0.5) * Lb, U(0, 0.05) * Lb), T = pt(m, Lb, U(-0.1, 0.2) * Lb, false, { mass: U(10, 200) });
  link(m, [O, T, R], 0.08, 0.04);
  const L0 = Math.hypot(m.points[2].x - m.points[1].x, m.points[2].y - m.points[1].y);
  cyl(m, G, R, { type: 'oscillate', amp: 0.15 * L0, freq: U(0.2, 1) });
  verify(m.name, 'hydraulic', m, {
    tEnd: 1 / m.motors[0].law.freq, expectDOF: 1,
    exact: (sys, fr) => { let err = 0; for (const f of fr) { const a = K(sys, G), b = K(sys, R); err = Math.max(err, Math.abs(Math.hypot(f.P[2 * b] - f.P[2 * a], f.P[2 * b + 1] - f.P[2 * a + 1]) - (L0 + 0.15 * L0 * Math.sin(2 * Math.PI * m.motors[0].law.freq * f.t)))); } return { what: 'cylinder length', err, tol: 1e-10 }; },
  });
}

// ---------------------------------------------------------------- K. forward dynamics: pendulums
for (let i = 0; i < 4; i++) {
  const L = U(0.2, 1.5), mass = U(0.2, 5), th0 = U(2, 6) * deg;
  const m = M(`pendulum L=${L.toFixed(2)} m`);
  const O = pt(m, 0, 0, true), P = pt(m, L * Math.sin(th0), -L * Math.cos(th0));
  m.links.push({ id: 'l1', points: [O, P], mass: { m: mass, IG: (mass * L * L) / 12, cg: [(L / 2) * Math.sin(th0), (-L / 2) * Math.cos(th0)] } });
  const T = 2 * Math.PI * Math.sqrt((L * 2) / (3 * 9.81)) * (1 + (th0 * th0) / 16);
  verify(m.name, 'forward dynamics', m, {
    forward: true, tEnd: 2.2 * T, steps: 1200,
    fwdCheck: (sys, fr) => {
      const k = K(sys, P), xs = fr.map((f) => f.P[2 * k]), cr = [];
      for (let q = 1; q < xs.length; q++) if (xs[q - 1] > 0 && xs[q] <= 0) cr.push(fr[q - 1].t + (xs[q - 1] / (xs[q - 1] - xs[q])) * (fr[q].t - fr[q - 1].t));
      const Ts = cr[1] - cr[0];
      return Math.abs(Ts - T) / T < 2e-3 ? true : `period ${Ts.toFixed(5)} vs ${T.toFixed(5)}`;
    },
  });
}
for (let i = 0; i < 3; i++) {
  const m = M(`double pendulum #${i + 1}`);
  const O = pt(m, 0, 0, true), A = pt(m, U(0.1, 0.2), U(-0.05, 0.05)), B = pt(m, U(0.25, 0.4), U(-0.1, 0.1));
  link(m, [O, A]); link(m, [A, B]);
  verify(m.name, 'forward dynamics', m, {
    forward: true, tEnd: 3, steps: 1500,
    fwdCheck: (sys, fr) => {
      const s2 = E.compile(m);
      const en = fr.map((f) => { const d = E.frameDynamics(s2, f); return d.KE + d.PEg; });
      const drift = Math.max(...en) - Math.min(...en), sc = Math.max(...fr.map((f) => E.frameDynamics(s2, f).KE));
      return drift / sc < 1e-4 ? true : `energy drift ${(drift / sc).toExponential(1)} of max KE`;
    },
  });
}

// ---------------------------------------------------------------- L. spring–damper systems (forward)
for (let i = 0; i < 3; i++) {
  const m = M(`spring-damped four-bar #${i + 1}`);
  const O2 = pt(m, 0, 0, true), O4 = pt(m, 0.1, 0, true), A = pt(m, 0.03, 0.04), B = pt(m, 0.11, 0.07), S = pt(m, 0.05, -0.05, true);
  link(m, [O2, A]); link(m, [A, B]); link(m, [O4, B]);
  m.springs.push({ id: 'k1', p1: S, p2: B, k: U(200, 2000), c: i === 0 ? 0 : U(0.5, 3), L0: 0.08 });
  verify(m.name, 'forward dynamics', m, {
    forward: true, tEnd: 1.5, steps: 1500,
    fwdCheck: (sys, fr) => {
      const s2 = E.compile(m);
      const en = fr.map((f) => { const d = E.frameDynamics(s2, f); return d.KE + d.PEg + d.PEs; });
      const sc = Math.max(...en) - Math.min(...en) || 1;
      if (i === 0) return (Math.max(...en) - Math.min(...en)) < 1e-4 * Math.max(...en.map(Math.abs)) + 1e-9 ? true : 'undamped energy not conserved';
      let rise = 0; for (let q = 1; q < en.length; q++) rise = Math.max(rise, en[q] - en[q - 1]);
      return rise < 1e-6 * sc ? true : `damped energy rose by ${rise.toExponential(1)}`;
    },
  });
}

// ---------------------------------------------------------------- M. the app's own example library
for (const ex of LEARN) {
  const m = ex.build();
  for (const l of m.links) { const P = l.points.map((id) => m.points.find((p) => p.id === id)).map((p) => [p.x, p.y]); l.mass = E.linkMassProps(P, l.width, l.thick, (E.MATERIALS.find((q) => q.id === l.material) || E.MATERIALS[0]).rho); }
  const per = Math.max(0, ...m.motors.map((mo) => E.lawPeriod(mo.law))) || 2;
  if (m.motors.length) verify(`library: ${ex.title}`, 'library', m, { tEnd: m.sim && m.sim.auto === false ? m.sim.tEnd : per, steps: 720 });
  else verify(`library: ${ex.title}`, 'library', m, { forward: true, tEnd: 2, steps: 800 });
}

// ---------------------------------------------------------------- report
const fams = [...new Set(results.map((r) => r.family))];
console.log(`\n${'Family'.padEnd(24)} pass/total`);
for (const f of fams) { const rs = results.filter((r) => r.family === f); console.log(`${f.padEnd(24)} ${rs.filter((r) => r.ok).length}/${rs.length}`); }
const bad = results.filter((r) => !r.ok);
console.log(`\nLock-ups met while generating random six-bars: ${lockups.length}, all at singular poses: ${lockups.every((q) => q.genuine)} (conditioning ${lockups.map((q) => q.cond.toExponential(0)).join(', ')})`);
console.log(`Refined in time (converged numeric check): ${results.filter((r) => r.refined && r.ok).length}`);
console.log(`\nTOTAL ${results.length - bad.length}/${results.length} mechanisms passed every check`);
for (const r of bad) console.log(`FAIL ${r.name}: ${r.notes.join('; ')}`);
if (process.argv.includes('--verbose')) for (const r of results) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name.padEnd(36)} ${r.metric || ''}`);
import('fs').then((fs) => fs.writeFileSync(new URL('./campaign-results.json', import.meta.url), JSON.stringify(results, null, 1)));
process.exitCode = bad.length ? 1 : 0;
