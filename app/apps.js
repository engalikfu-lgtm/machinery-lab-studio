// Machinery Lab — engineering applications (ANALYSIS workspace).
import * as E from './engine.js';
import { fmt } from './plot.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const deg = Math.PI / 180;
const KGCM = 0.0980665; // N·m per kg·cm
const pill = (sf, good = 2, ok = 1.25) => !isFinite(sf) ? '<span class="pill ok">n/a</span>' : sf > 100 ? '<span class="pill ok">&gt; 100</span>' : sf >= good ? `<span class="pill ok">${fmt(sf, 3)}</span>` : sf >= ok ? `<span class="pill warn">${fmt(sf, 3)}</span>` : `<span class="pill bad">${fmt(sf, 3)}</span>`;
const num = (id, label, val, unit, step = 'any') => `<div class="fld"><label for="${id}">${label}</label><div class="u"><input type="number" id="${id}" value="${val}" step="${step}"><span>${unit}</span></div></div>`;
const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / Math.max(1, a.length));
const maxAbs = (a) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const remember = {};
const val = (el, id, def) => { const x = el.querySelector('#' + id); const v = x ? parseFloat(x.value) : NaN; remember[id] = isFinite(v) ? v : def; return remember[id]; };
const rv = (id, def) => (remember[id] ?? def);

function needMotion(ctx, el) {
  if (!ctx.frames.length || !ctx.model.motors.length) {
    el.innerHTML += `<p class="note">Add a motor or cylinder and run the motion first. These tools work on the computed cycle.</p>`;
    return false;
  }
  if (ctx.mode === 'fwd') el.innerHTML += `<p class="note">Showing results of the forward-dynamics simulation.</p>`;
  return true;
}

// ------------------------------------------------ motor & actuator sizing
function motorApp(el, ctx) {
  el.innerHTML = `<p class="note">Required torque, speed and power for every drive over the computed cycle, from inverse dynamics: link inertia, gravity, springs and applied loads.</p>`;
  if (!needMotion(ctx, el)) return;
  const dyn = ctx.dyn();
  el.innerHTML += `<div class="sec">Design margins</div>${num('mSF', 'Safety factor', rv('mSF', 1.5), '×', 0.1)}${num('mEta', 'Gearbox efficiency', rv('mEta', 85), '%', 1)}${num('mRpm', 'Motor rated speed', rv('mRpm', 3000), 'rpm', 10)}${num('mServo', 'Servo stall torque', rv('mServo', 10), 'kg·cm', 0.5)}${num('mBar', 'Hydraulic pressure', rv('mBar', 160), 'bar', 5)}<div id="mOut"></div>`;
  const out = el.querySelector('#mOut');
  const draw = () => {
    const SF = val(el, 'mSF', 1.5), eta = val(el, 'mEta', 85) / 100, nM = val(el, 'mRpm', 3000), servo = val(el, 'mServo', 10) * KGCM, bar = val(el, 'mBar', 160);
    let h = '';
    for (const mo of ctx.model.motors) {
      const T = dyn.map((d) => (ctx.mode === 'fwd' ? (mo.kind === 'linear' ? d.motorForce?.[mo.id] : d.motorTorque?.[mo.id]) : d.effort[mo.id]) ?? NaN);
      const sp = ctx.frames.map((fr, i) => ctx.driveRate(mo, i));
      const P = T.map((v, i) => v * sp[i]);
      const dt = ctx.frames.length > 1 ? ctx.frames[1].t - ctx.frames[0].t : 0;
      const Epos = P.reduce((s, v) => s + Math.max(0, v) * dt, 0);
      if (mo.kind === 'linear') {
        const push = Math.max(0, ...T.filter(isFinite)), pull = Math.max(0, ...T.filter(isFinite).map((v) => -v));
        const vmax = maxAbs(sp);
        const p = bar * 1e5;
        const bore = Math.sqrt((4 * push * SF) / (Math.PI * p));
        const std = [20, 25, 32, 40, 50, 63, 80, 100, 125, 140, 160, 180, 200, 250, 320];
        const pick = std.find((d) => d / 1000 >= bore) || Math.ceil(bore * 1000);
        const A = (Math.PI * (pick / 1000) ** 2) / 4;
        h += `<div class="sec">${esc(mo.name)} · linear</div><table class="kv">
          <tr><td>Peak push force</td><td>${fmt(push)} N</td></tr><tr><td>Peak pull force</td><td>${fmt(pull)} N</td></tr>
          <tr><td>Peak speed</td><td>${fmt(vmax * 1000)} mm/s</td></tr><tr><td>Peak power</td><td>${fmt(maxAbs(P))} W</td></tr>
          <tr><td>Energy delivered per cycle</td><td>${fmt(Epos)} J</td></tr>
          <tr class="hl"><td>Bore needed at ${fmt(bar)} bar (×${SF})</td><td>${fmt(bore * 1000)} mm</td></tr>
          <tr class="hl"><td>Standard bore</td><td>⌀${pick} mm</td></tr>
          <tr><td>Flow at peak speed</td><td>${fmt(A * vmax * 60000)} L/min</td></tr></table>`;
      } else {
        const Tpk = maxAbs(T), Trms = rms(T.filter(isFinite)), w = maxAbs(sp), n = (w * 60) / (2 * Math.PI);
        const ratio = n > 0 ? nM / n : NaN;
        const servoMargin = servo / Tpk;
        h += `<div class="sec">${esc(mo.name)} · rotary</div><table class="kv">
          <tr><td>Peak torque</td><td>${fmt(Tpk)} N·m</td></tr><tr><td>RMS torque</td><td>${fmt(Trms)} N·m</td></tr>
          <tr><td>Peak torque</td><td>${fmt(Tpk / KGCM)} kg·cm</td></tr>
          <tr><td>Peak speed</td><td>${fmt(n)} rpm</td></tr><tr><td>Peak power</td><td>${fmt(maxAbs(P))} W</td></tr>
          <tr><td>Energy delivered per cycle</td><td>${fmt(Epos)} J</td></tr>
          <tr class="hl"><td>Output rating (×${SF}): continuous</td><td>${fmt(Trms * SF)} N·m</td></tr>
          <tr class="hl"><td>Output rating (×${SF}): peak</td><td>${fmt(Tpk * SF)} N·m</td></tr>
          <tr><td>Gear ratio for a ${fmt(nM)} rpm motor</td><td>${isFinite(ratio) ? fmt(ratio, 3) + ' : 1' : '—'}</td></tr>
          <tr><td>Motor-side peak torque</td><td>${isFinite(ratio) ? fmt((Tpk * SF) / (ratio * eta)) + ' N·m' : '—'}</td></tr>
          <tr><td>Motor power (×${SF}, η ${fmt(eta * 100)}%)</td><td>${fmt((maxAbs(P) * SF) / eta)} W</td></tr>
          <tr><td>Servo ${fmt(servo / KGCM)} kg·cm: margin on peak</td><td>${pill(servoMargin, 2, 1.2)}</td></tr></table>`;
      }
      h += `<div class="row"><button class="btn" data-plot="${mo.id}">Plot ${mo.kind === 'linear' ? 'force' : 'torque'} and power</button></div>`;
    }
    out.innerHTML = h + `<p class="note">Peak and RMS come from the ${ctx.frames.length} computed steps. Friction is not modelled: add margin, or add a damper or opposing load.</p>`;
    out.querySelectorAll('[data-plot]').forEach((b) => b.addEventListener('click', () => ctx.setPlot([`mo:${b.dataset.plot}:eff`, `mo:${b.dataset.plot}:pow`])));
  };
  el.addEventListener('input', draw);
  draw();
}

// ------------------------------------------------ flywheel
function flywheelApp(el, ctx) {
  el.innerHTML = `<p class="note">Flywheel inertia that limits the speed fluctuation of a constant-speed crank to a chosen coefficient C<sub>s</sub> = (ω<sub>max</sub> − ω<sub>min</sub>)/ω<sub>avg</sub>.</p>`;
  if (!needMotion(ctx, el)) return;
  const mo = ctx.model.motors.find((m) => m.kind !== 'linear' && m.law && m.law.type === 'speed');
  if (!mo) { el.innerHTML += `<p class="note">Needs a rotary motor with a constant-speed law.</p>`; return; }
  const dyn = ctx.dyn();
  el.innerHTML += `${num('fCs', 'Coefficient Cs', rv('fCs', 0.02), '', 0.005)}${num('fT', 'Disc thickness', rv('fT', 20), 'mm', 1)}<div class="fld"><label for="fMat">Material</label><select id="fMat">${E.MATERIALS.map((m) => `<option value="${m.id}" ${m.id === rv('fMat', 'steel') ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div><div id="fOut"></div>`;
  const out = el.querySelector('#fOut');
  const draw = () => {
    const Cs = Math.max(1e-4, val(el, 'fCs', 0.02)), t = val(el, 'fT', 20) / 1000;
    remember.fMat = el.querySelector('#fMat').value;
    const mat = E.MATERIALS.find((m) => m.id === remember.fMat);
    const T = dyn.map((d) => d.effort[mo.id]);
    const w = Math.abs(mo.law.rate);
    const n = T.length - 1;
    const Tm = T.slice(0, n).reduce((s, v) => s + v, 0) / n;
    const dth = (w * (ctx.frames[1].t - ctx.frames[0].t));
    let E1 = 0, emin = 0, emax = 0;
    for (let i = 0; i < n; i++) { E1 += (T[i] - Tm) * dth; emin = Math.min(emin, E1); emax = Math.max(emax, E1); }
    const dE = emax - emin, I = dE / (Cs * w * w);
    const R = Math.pow((2 * I) / (Math.PI * mat.rho * t), 0.25);
    const m = mat.rho * Math.PI * R * R * t;
    out.innerHTML = `<table class="kv"><tr><td>Mean (load) torque</td><td>${fmt(Tm)} N·m</td></tr>
      <tr><td>Energy fluctuation ΔE</td><td>${fmt(dE)} J</td></tr><tr><td>Average speed</td><td>${fmt((w * 60) / (2 * Math.PI))} rpm</td></tr>
      <tr class="hl"><td>Flywheel inertia needed</td><td>${fmt(I)} kg·m²</td></tr>
      <tr class="hl"><td>Solid disc radius</td><td>${fmt(R * 1000)} mm</td></tr><tr><td>Disc mass</td><td>${fmt(m)} kg</td></tr></table>
      <p class="note">A motor sized for the mean torque, with this flywheel, holds speed within ±${fmt(Cs * 50)} %. Without it the motor must supply the peak torque instead.</p>`;
  };
  el.addEventListener('input', draw);
  el.addEventListener('change', draw);
  draw();
}

// ------------------------------------------------ strength
// ------------------------------------------------ link strength: N/V/M along each bar, pins, holes, fatigue, buckling
const SUT = { steel: 420e6, ss304: 505e6, al6061: 310e6, brass: 400e6, pla: 55e6, abs: 44e6, acrylic: 72e6 };
const PLASTIC = new Set(['pla', 'abs', 'acrylic']);
const REL = { '50': 1, '90': 0.897, '99': 0.814, '99.9': 0.753 };
const SURF = { ground: [1.58, -0.085], machined: [4.51, -0.265], hotrolled: [57.7, -0.718], printed: null };
// Internal force diagrams of a two-pin bar at one frame (signed). x from pin i to pin j.
function barDiagram(Fi, ri, rj, ai, aj, mu, g, nSec, pointLoads) {
  const dx = rj[0] - ri[0], dy = rj[1] - ri[1], L = Math.hypot(dx, dy) || 1e-9;
  const u = [dx / L, dy / L], n = [-u[1], u[0]];
  const xs = [], N = [], V = [], M = [];
  for (let s = 0; s <= nSec; s++) {
    const x = (L * s) / nSec;
    let Fx = Fi[0], Fy = Fi[1], Mz = -x * (u[0] * Fi[1] - u[1] * Fi[0]);
    const nq = 6;
    for (let q = 0; q < nq; q++) {
      const xi = (x * (q + 0.5)) / nq, w = x / nq, fr = xi / L;
      const ax = ai[0] + fr * (aj[0] - ai[0]), ay = ai[1] + fr * (aj[1] - ai[1]);
      const qx = -mu * ax * w, qy = mu * (-g - ay) * w;
      Fx += qx; Fy += qy; Mz += -(x - xi) * (u[0] * qy - u[1] * qx);
    }
    for (const pl of pointLoads) { if (pl.x >= x) continue; Fx += pl.F[0]; Fy += pl.F[1]; Mz += -(x - pl.x) * (u[0] * pl.F[1] - u[1] * pl.F[0]); }
    xs.push(x); N.push(-(Fx * u[0] + Fy * u[1])); V.push(-(Fx * n[0] + Fy * n[1])); M.push(-Mz);
  }
  return { xs, N, V, M, L };
}
export function analyzeLinks(ctx, o = {}) {
  const dp = (o.pin ?? 4) / 1000, Kout = o.K ?? 1, rel = REL[o.rel ?? '90'] || 0.897, surf = o.surf ?? 'machined';
  const dyn = ctx.dyn(), frames = ctx.frames, sys = ctx.sys, NS = 20;
  const res = [];
  for (const l of sys.links) {
    const ml = ctx.model.links.find((q) => q.id === l.id);
    const mat = ctx.mat(ml.material), Sy = mat.Sy, Sut = SUT[ml.material] || Sy * 1.2, plastic = PLASTIC.has(ml.material);
    const w = ml.width || 0.01, t = ml.thick || 0.004;
    const dh = Math.min(dp * 1.02, w * 0.8);
    const r = { id: l.id, name: ml.name, mat: mat.name, matId: ml.material, w, t, checks: [], plate: l.ks.length > 2 };
    // pin forces over the cycle
    let Fpin = 0, fPinFrame = 0;
    dyn.forEach((d, f) => { for (const k of l.ks) { const F = d.pin[`${l.id}@${sys.ids[k]}`]; if (F) { const v = Math.hypot(F[0], F[1]); if (v > Fpin) { Fpin = v; fPinFrame = f; } } } });
    const tauPin = Fpin / ((Math.PI * dp * dp) / 4), sigB = Fpin / (dh * t), eEdge = w / 2, tauTear = Fpin / (2 * Math.max(eEdge - dh / 2, 1e-5) * t);
    r.checks.push({ mode: 'Pin shear', stress: tauPin, allow: 0.577 * 530e6, note: 'steel pin, single shear' });
    r.checks.push({ mode: 'Bearing at hole', stress: sigB, allow: Sy, note: `F / (d·t)` });
    r.checks.push({ mode: 'Tear-out at end', stress: tauTear, allow: 0.577 * Sy, note: 'end radius = w/2' });
    r.Fpin = Fpin; r.fPin = fPinFrame;
    if (!r.plate) {
      const mu = (l.mass || 0) / l.L;
      const A = w * t, Ib = (t * w ** 3) / 12, cc = w / 2, Anet = Math.max((w - dh) * t, 1e-9);
      const dw = dh / w, Kt = Math.max(1, 3 - 3.14 * dw + 3.667 * dw * dw - 1.527 * dw ** 3), Kf = 1 + (plastic ? 1 : 0.8) * (Kt - 1);
      // per section & fibre: stress history
      const top = Array.from({ length: NS + 1 }, () => [Infinity, -Infinity]), bot = Array.from({ length: NS + 1 }, () => [Infinity, -Infinity]);
      let sMax = 0, tMax = 0, fCrit = 0, Nc = 0, Nt = 0, critDiag = null;
      const sigT = [];
      const endN = [[Infinity, -Infinity], [Infinity, -Infinity]];
      frames.forEach((fr, f) => {
        const d = dyn[f];
        const Fi = d.pin[`${l.id}@${sys.ids[l.i]}`] || [0, 0];
        const ri = [fr.P[2 * l.i], fr.P[2 * l.i + 1]], rj = [fr.P[2 * l.j], fr.P[2 * l.j + 1]];
        const ai = [fr.A[2 * l.i], fr.A[2 * l.i + 1]], aj = [fr.A[2 * l.j], fr.A[2 * l.j + 1]];
        const ux = rj[0] - ri[0], uy = rj[1] - ri[1], Lc = Math.hypot(ux, uy) || 1;
        const pls = (d.contact || []).filter((q) => q.owner === l.id).map((q) => ({ x: ((fr.P[2 * q.k] - ri[0]) * ux + (fr.P[2 * q.k + 1] - ri[1]) * uy) / Lc, F: q.F }));
        const D = barDiagram(Fi, ri, rj, ai, aj, mu, ctx.sys.g, NS, pls);
        let fMax = 0;
        for (let s = 0; s <= NS; s++) {
          const st = D.N[s] / A + (D.M[s] * cc) / Ib, sb = D.N[s] / A - (D.M[s] * cc) / Ib;
          top[s][0] = Math.min(top[s][0], st); top[s][1] = Math.max(top[s][1], st);
          bot[s][0] = Math.min(bot[s][0], sb); bot[s][1] = Math.max(bot[s][1], sb);
          const sm = Math.max(Math.abs(st), Math.abs(sb));
          if (sm > fMax) fMax = sm;
          tMax = Math.max(tMax, (1.5 * Math.abs(D.V[s])) / A);
          if (D.N[s] < -Nc) Nc = -D.N[s];
          if (D.N[s] > Nt) Nt = D.N[s];
        }
        for (const [e, s] of [[0, 0], [1, NS]]) { endN[e][0] = Math.min(endN[e][0], D.N[s]); endN[e][1] = Math.max(endN[e][1], D.N[s]); }
        sigT.push(fMax);
        if (fMax > sMax) { sMax = fMax; fCrit = f; critDiag = D; }
      });
      const seq = Math.hypot(sMax, Math.sqrt(3) * tMax * 0); // bending peak at the fibre, shear peak at the axis: checked separately
      r.checks.unshift({ mode: 'Yield (axial + bending)', stress: seq, allow: Sy, note: 'peak fibre stress σ = N/A ± Mc/I' });
      r.checks.push({ mode: 'Transverse shear', stress: tMax, allow: 0.577 * Sy, note: 'τ = 1.5 V/A' });
      const nNet = Math.max(Math.abs(endN[0][0]), Math.abs(endN[0][1]), Math.abs(endN[1][0]), Math.abs(endN[1][1])) / Anet;
      r.checks.push({ mode: plastic ? 'Net section at hole (with Kt)' : 'Net section at hole', stress: plastic ? Kt * nNet : nNet, allow: Sy, note: `A_net = (w − d)·t${plastic ? `, Kt = ${fmt(Kt, 3)}` : ''}` });
      // buckling, both axes (in-plane pinned, out-of-plane factor K)
      if (Nc > 1e-9) {
        const E_ = mat.E, Lp = l.L;
        const axes = [{ I: (t * w ** 3) / 12, K: 1 }, { I: (w * t ** 3) / 12, K: Kout }];
        let Pcr = Infinity, how = '';
        for (const ax of axes) {
          const rg = Math.sqrt(ax.I / A), sl = (ax.K * Lp) / rg, slc = Math.sqrt((2 * Math.PI ** 2 * E_) / Sy);
          const P = sl > slc ? (Math.PI ** 2 * E_ * ax.I) / (ax.K * Lp) ** 2 : A * (Sy - (Sy * sl) ** 2 / (4 * Math.PI ** 2 * E_));
          if (P < Pcr) { Pcr = P; how = `${sl > slc ? 'Euler' : 'Johnson'}, KL/r = ${fmt(sl, 3)}`; }
        }
        r.checks.push({ mode: 'Buckling', stress: Nc, allow: Pcr, note: how, force: true });
      }
      // fatigue: Goodman on every section / fibre, and at the holes with Kf
      const ab = SURF[surf], ka = plastic || !ab ? 0.7 : Math.min(1, ab[0] * (Sut / 1e6) ** ab[1]);
      const de = 0.808 * Math.sqrt(w * t * 1e6), kb = de < 2.79 ? 1 : de <= 51 ? 1.24 * de ** -0.107 : 0.86;
      const Sep = plastic ? 0.25 * Sut : ml.material === 'al6061' ? 0.4 * Sut : Math.min(0.5 * Sut, 700e6);
      const Se = ka * kb * rel * Sep;
      const good = (mn, mx) => { const sa = (mx - mn) / 2, sm = (mx + mn) / 2; if (sa < 1) return Infinity; return sm > 0 ? 1 / (sa / Se + sm / Sut) : Se / sa; };
      let nf = Infinity, nfSa = 0;
      for (let s = 0; s <= NS; s++) for (const [mn, mx] of [top[s], bot[s]]) { const n = good(mn, mx); if (n < nf) { nf = n; nfSa = (mx - mn) / 2; } }
      let nfHole = Infinity;
      for (const [mn, mx] of endN) nfHole = Math.min(nfHole, good((Kf * mn) / Anet, (Kf * mx) / Anet));
      r.checks.push({ mode: 'Fatigue, body (Goodman)', stress: nfSa, allow: Se, sf: nf, note: `Se = ${fmt(Se / 1e6, 3)} MPa (ka ${fmt(ka, 2)}, kb ${fmt(kb, 2)}, ke ${rel})` });
      r.checks.push({ mode: 'Fatigue at hole (Kf)', stress: NaN, allow: Se, sf: nfHole, note: `Kf = ${fmt(Kf, 3)}` });
      Object.assign(r, { sigT, fCrit, critDiag, Nc, Nt, sMax, Kt, Se, L: l.L });
    }
    for (const c of r.checks) if (c.sf === undefined) c.sf = c.stress > 0 ? c.allow / c.stress : Infinity;
    const w0 = r.checks.reduce((a, b) => (b.sf < a.sf ? b : a));
    r.sf = w0.sf; r.mode = w0.mode;
    res.push(r);
  }
  return res;
}
export function stressSummary(ctx, o) { return analyzeLinks(ctx, o).map((r) => ({ id: r.id, name: r.name, sf: r.sf, mode: r.mode })); }

function diagramSvg(r) {
  const D = r.critDiag;
  if (!D) return '';
  const W = 330, pad = 14, rows = [['N', D.N, 'N', 1], ['V', D.V, 'N', 1], ['M', D.M, 'N·mm', 1000]];
  const X = (x) => pad + (x / D.L) * (W - 2 * pad);
  let h = `<svg class="ndiag" viewBox="0 0 ${W} 236" role="img" aria-label="Axial, shear and moment diagrams at the critical instant">`;
  // bar with its pins
  h += `<rect x="${pad}" y="8" width="${W - 2 * pad}" height="14" rx="7" class="nd-bar"/><circle cx="${pad}" cy="15" r="4.5" class="nd-pin"/><circle cx="${W - pad}" cy="15" r="4.5" class="nd-pin"/>`;
  rows.forEach(([lab, arr, unit, sc], i) => {
    const y0 = 70 + i * 62, amp = 20, mx = Math.max(...arr.map(Math.abs), 1e-12);
    const pts = arr.map((v, k) => `${X(D.xs[k]).toFixed(1)},${(y0 - (v / mx) * amp).toFixed(1)}`);
    h += `<line x1="${pad}" y1="${y0}" x2="${W - pad}" y2="${y0}" class="nd-ax"/>`;
    h += `<polygon points="${X(0)},${y0} ${pts.join(' ')} ${X(D.L)},${y0}" class="nd-f nd-${lab}"/>`;
    h += `<polyline points="${pts.join(' ')}" class="nd-l nd-${lab}"/>`;
    const iMax = arr.reduce((b, v, k) => (Math.abs(v) > Math.abs(arr[b]) ? k : b), 0);
    h += `<text x="4" y="${y0 - amp - 8}" class="nd-t">${{ N: 'Axial N', V: 'Shear V', M: 'Moment M' }[lab]}</text><text x="${W - pad}" y="${y0 - amp - 8}" text-anchor="end" class="nd-v">peak ${fmt(arr[iMax] * sc, 3)} ${unit}</text>`;
  });
  return h + '</svg>';
}
function sparkSvg(vals, iCrit, allow) {
  const W = 330, H = 54, mx = Math.max(...vals, allow ? allow * 0.05 : 0, 1);
  const pts = vals.map((v, i) => `${((i / (vals.length - 1)) * W).toFixed(1)},${(H - 4 - (v / mx) * (H - 10)).toFixed(1)}`).join(' ');
  const xc = (iCrit / (vals.length - 1)) * W;
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-label="Peak stress over the cycle"><polyline points="${pts}"/><line x1="${xc}" x2="${xc}" y1="0" y2="${H}" class="crit"/></svg>`;
}
function strengthApp(el, ctx) {
  el.innerHTML = `<p class="note">Stress in every link over the whole cycle, from the joint forces of inverse dynamics. Bars get axial, shear and bending diagrams; every link gets pin, hole and fatigue checks.</p>`;
  if (!needMotion(ctx, el)) return;
  el.innerHTML += `<div class="sgrid">${num('sPin', 'Pin Ø', rv('sPin', 4), 'mm', 0.5)}${num('sK', 'Buckling K (out of plane)', rv('sK', 1), '', 0.1)}
    <div class="fld"><label for="sRel">Reliability</label><select id="sRel">${Object.keys(REL).map((k) => `<option value="${k}" ${k === String(rv('sRel', '90')) ? 'selected' : ''}>${k} %</option>`).join('')}</select></div>
    <div class="fld"><label for="sSurf">Surface</label><select id="sSurf">${[['machined', 'Machined'], ['ground', 'Ground'], ['hotrolled', 'Hot-rolled'], ['printed', '3D printed']].map(([k, t]) => `<option value="${k}" ${k === rv('sSurf', 'machined') ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div><div id="sOut"></div>`;
  const out = el.querySelector('#sOut');
  let pick = remember.sLink || null;
  const draw = () => {
    remember.sRel = el.querySelector('#sRel').value; remember.sSurf = el.querySelector('#sSurf').value;
    const res = analyzeLinks(ctx, { pin: val(el, 'sPin', 4), K: val(el, 'sK', 1), rel: remember.sRel, surf: remember.sSurf });
    if (!res.length) { out.innerHTML = '<p class="note">No links to check.</p>'; return; }
    const worst = res.reduce((a, b) => (b.sf < a.sf ? b : a));
    if (!pick || !res.some((r) => r.id === pick)) pick = worst.id;
    const r = res.find((q) => q.id === pick);
    const target = PLASTIC.has(r.matId) ? 3 : 2;
    const verdict = (sf, tg) => (sf >= tg ? 'ok' : sf >= 1.2 ? 'warn' : 'bad');
    let h = `<div class="sec">All links</div><div class="slist">${res.map((q) => `<button class="srow${q.id === pick ? ' on' : ''}" data-id="${esc(q.id)}"><span class="nm">${esc(q.name)}</span><span class="md">${esc(q.mode)}</span>${pill(q.sf, PLASTIC.has(q.matId) ? 3 : 2, 1.2)}</button>`).join('')}</div>`;
    h += `<div class="sverd ${verdict(r.sf, target)}"><div><div class="k">${esc(r.name)} · ${esc(r.mat)}</div><b>${r.sf >= target ? 'Passes' : r.sf >= 1.2 ? 'Marginal' : 'Fails'}: SF ${r.sf > 100 ? '> 100' : fmt(r.sf, 3)}</b><span>governed by ${esc(r.mode.toLowerCase())} · target ${target}</span></div></div>`;
    if (!r.plate) {
      h += `<div class="sec">Force diagrams · critical instant</div><div class="note">At t = ${fmt(ctx.frames[r.fCrit].t, 3)} s, where the fibre stress peaks. x runs from the first pin to the second.</div>${diagramSvg(r)}`;
      h += `<div class="sec">Peak fibre stress over the cycle</div>${sparkSvg(r.sigT.map((v) => v / 1e6), r.fCrit)}<div class="note">max ${fmt(r.sMax / 1e6, 3)} MPa · yield ${fmt(ctx.mat(r.matId).Sy / 1e6, 3)} MPa</div>`;
    } else h += `<p class="note">${esc(r.name)} is a plate: pin, bearing and tear-out checks only. Model it as bars to get stress diagrams.</p>`;
    h += `<div class="sec">Checks</div><table class="tbl stbl"><thead><tr><th>Mode</th><th class="n">Load</th><th class="n">Limit</th><th class="n">SF</th></tr></thead><tbody>${r.checks.map((c) => `<tr><td>${esc(c.mode)}<div class="sn">${esc(c.note || '')}</div></td><td class="n">${isFinite(c.stress) ? (c.force ? fmt(c.stress, 3) + ' N' : fmt(c.stress / 1e6, 3) + ' MPa') : '—'}</td><td class="n">${c.force ? fmt(c.allow, 3) + ' N' : fmt(c.allow / 1e6, 3) + ' MPa'}</td><td class="n">${pill(c.sf, target, 1.2)}</td></tr>`).join('')}</tbody></table>`;
    h += `<div class="row">${r.plate ? '' : `<button class="btn" id="sGo">Go to critical instant</button>`}<button class="btn" id="sPlot">Plot pin forces</button></div>
      <p class="note">Section ${fmt(r.w * 1000, 3)} × ${fmt(r.t * 1000, 3)} mm (width × thickness, set in the link’s properties). Fatigue uses the Goodman line with Marin factors; holes use Peterson’s Kt for a plate with a hole and notch sensitivity 0.8 (1 for plastics). Not included: pin-lug contact, friction, clearance impacts, print-layer weakness.</p>`;
    out.innerHTML = h;
    out.querySelectorAll('.srow').forEach((b) => b.addEventListener('click', () => { pick = remember.sLink = b.dataset.id; draw(); }));
    const go = out.querySelector('#sGo');
    if (go) go.onclick = () => ctx.setFrame(r.fCrit);
    out.querySelector('#sPlot').onclick = () => { const l = ctx.sys.links.find((q) => q.id === r.id); ctx.setPlot(l.ks.map((k) => `pin:${l.id}@${ctx.sys.ids[k]}`)); };
  };
  el.addEventListener('change', draw);
  draw();
}

// ------------------------------------------------ linkage check: a few clear answers
function linkageApp(el, ctx) {
  const m = ctx.model, sys = ctx.sys, info = E.dofInfo(sys);
  const n = sys.links.length + 1;
  let j1 = 0;
  m.points.forEach((p, k) => { const cnt = sys.links.filter((l) => l.ks.includes(k)).length + (p.fixed ? 1 : 0); if (cnt > 1) j1 += cnt - 1; });
  const j2 = (m.sliders || []).length + (m.gears || []).length, kutz = 3 * (n - 1) - 2 * j1 - j2;
  const drives = m.motors.length, need = info.mechDOF - drives;
  const card = (k, big, line, state) => `<div class="lcard ${state || ''}"><div class="k">${k}</div><div class="big">${big}</div><div class="ln">${line}</div></div>`;
  let h = '';
  h += card('Mobility', `${info.mechDOF} DOF`, `M = 3(n−1) − 2j₁ − j₂ = 3(${n}−1) − 2·${j1} − ${j2} = ${kutz}${kutz !== info.mechDOF ? ' (special geometry)' : ''}`, need === 0 ? 'ok' : 'warn')
    .replace('</div></div>', `</div><div class="tag">${need === 0 ? 'Fully driven' : need > 0 ? `Add ${need} drive${need > 1 ? 's' : ''}` : `Remove ${-need} drive${need < -1 ? 's' : ''}`}</div></div>`);
  const fb = detectFourBar(m, sys);
  let mus = null;
  if (fb) {
    const gr = E.grashof([fb.a, fb.b, fb.c, fb.d]);
    let cls = 'Triple-rocker';
    if (gr.type === 'Grashof') cls = Math.abs(gr.S - fb.d) < 1e-9 ? 'Drag link' : Math.abs(gr.S - fb.b) < 1e-9 ? 'Double-rocker' : 'Crank-rocker';
    if (gr.type === 'change-point') cls = 'Change-point';
    const sl = (gr.S + gr.L) * 1000, pq = (gr.P + gr.Q) * 1000, mx = Math.max(sl, pq);
    h += card('Grashof class', cls, `<div class="gbar"><span>S+L</span><i style="width:${(sl / mx) * 100}%"></i><em>${fmt(sl, 4)}</em></div><div class="gbar"><span>P+Q</span><i style="width:${(pq / mx) * 100}%"></i><em>${fmt(pq, 4)}</em></div>`, gr.type === 'non-Grashof' ? 'info' : 'ok');
    if (ctx.frames.length > 2) mus = ctx.frames.map((fr) => { const u = [fr.P[2 * fb.kA] - fr.P[2 * fb.kB], fr.P[2 * fb.kA + 1] - fr.P[2 * fb.kB + 1]], v = [fr.P[2 * fb.kO4] - fr.P[2 * fb.kB], fr.P[2 * fb.kO4 + 1] - fr.P[2 * fb.kB + 1]]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))))) / deg; });
  } else if (ctx.frames.length > 2) {
    // worst joint between two links
    let best = null;
    m.points.forEach((p, k) => {
      const ls = sys.links.filter((l) => l.ks.includes(k));
      if (ls.length < 2) return;
      const other = (l) => (l.i === k ? l.j : l.i), a = other(ls[0]), b = other(ls[1]);
      const vals = ctx.frames.map((fr) => { const u = [fr.P[2 * a] - fr.P[2 * k], fr.P[2 * a + 1] - fr.P[2 * k + 1]], v = [fr.P[2 * b] - fr.P[2 * k], fr.P[2 * b + 1] - fr.P[2 * k + 1]]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1)))) / deg; });
      const dev = Math.max(...vals.map((x) => Math.abs(90 - x)));
      if (!best || dev > best.dev) best = { dev, vals, name: p.name };
    });
    if (best) mus = best.vals;
  }
  if (mus) {
    const mn = Math.min(...mus), mx = Math.max(...mus), ok = mn >= 40 && mx <= 140;
    const W = 300, H = 70, Y = (v) => H - 6 - (v / 180) * (H - 12);
    const pts = mus.map((v, i) => `${((i / (mus.length - 1)) * W).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    h += card('Transmission angle', `${fmt(mn, 3)}° – ${fmt(mx, 3)}°`, `<svg class="mu" viewBox="0 0 ${W} ${H}"><rect x="0" y="${Y(140)}" width="${W}" height="${Y(40) - Y(140)}" class="band"/><line x1="0" x2="${W}" y1="${Y(90)}" y2="${Y(90)}" class="mid"/><polyline points="${pts}"/></svg><div>${ok ? 'Inside the 40°–140° band: good force transmission.' : 'Leaves the 40°–140° band: joint forces rise near the worst position.'}</div>`, ok ? 'ok' : 'warn');
  }
  if (ctx.frames.length > 2) {
    const bad = ctx.frames.filter((f) => f.cond < 0.02).map((f) => f.t);
    h += card('Dead centres', bad.length ? `${bad.length}` : 'None', bad.length ? `Near t = ${bad.slice(0, 4).map((t) => fmt(t, 3)).join(', ')} s` : 'No singular position along the motion.', bad.length ? 'warn' : 'ok');
    if (fb && ctx.frames.length > 4) {
      const ang = ctx.frames.map((fr) => Math.atan2(fr.P[2 * fb.kB + 1] - fr.P[2 * fb.kO4 + 1], fr.P[2 * fb.kB] - fr.P[2 * fb.kO4]));
      for (let i = 1; i < ang.length; i++) { while (ang[i] - ang[i - 1] > Math.PI) ang[i] -= 2 * Math.PI; while (ang[i] - ang[i - 1] < -Math.PI) ang[i] += 2 * Math.PI; }
      const iMax = ang.indexOf(Math.max(...ang)), iMin = ang.indexOf(Math.min(...ang)), T = ctx.frames[ctx.frames.length - 1].t;
      const t1 = Math.abs(ctx.frames[iMax].t - ctx.frames[iMin].t), t2 = T - t1;
      if (t1 > 0 && t2 > 0 && (Math.max(...ang) - Math.min(...ang)) < 2 * Math.PI * 0.95) h += card('Time ratio', fmt(Math.max(t1, t2) / Math.min(t1, t2), 4), `Rocker swing ${fmt((Math.max(...ang) - Math.min(...ang)) / deg, 4)}°`, 'info');
    }
  } else h += `<p class="note">Run the motion for transmission angle, dead centres and time ratio.</p>`;
  el.innerHTML = `<div class="lcards">${h}</div>`;
}

export function detectFourBar(m, sys) {
  const fixedK = new Set(m.points.map((p, k) => (p.fixed ? k : -1)).filter((k) => k >= 0));
  const moving = sys.links;
  if (moving.length !== 3 || (m.sliders || []).length || (m.gears || []).length) return null;
  const grounded = moving.filter((l) => fixedK.has(l.i) !== fixedK.has(l.j));
  if (grounded.length !== 2) return null;
  const coupler = moving.find((l) => !grounded.includes(l));
  if (!coupler) return null;
  const mo = m.motors[0];
  const motorK = mo ? sys.idx.get(mo.a) : -1;
  let crank = grounded.find((l) => l.i === motorK || l.j === motorK) || grounded[0];
  const rocker = grounded.find((l) => l !== crank);
  const piv = (l) => (fixedK.has(l.i) ? l.i : l.j), tip = (l) => (fixedK.has(l.i) ? l.j : l.i);
  const kA = tip(crank), kB = tip(rocker), kO2 = piv(crank), kO4 = piv(rocker);
  if (!coupler.ks.includes(kA) || !coupler.ks.includes(kB)) return null;
  const P = sys.P0, d = (p, q) => Math.hypot(P[2 * p] - P[2 * q], P[2 * p + 1] - P[2 * q + 1]);
  return { a: d(kO2, kA), b: d(kA, kB), c: d(kO4, kB), d: d(kO2, kO4), kA, kB, kO2, kO4 };
}

// ------------------------------------------------ synthesis: function generator (Freudenstein)
const FUNCS = [
  { id: 'log10', label: 'y = log₁₀ x', f: Math.log10, x0: 1, x1: 2 },
  { id: 'sq', label: 'y = x²', f: (x) => x * x, x0: 0, x1: 1 },
  { id: 'sqrt', label: 'y = √x', f: Math.sqrt, x0: 1, x1: 4 },
  { id: 'inv', label: 'y = 1/x', f: (x) => 1 / x, x0: 1, x1: 2 },
  { id: 'sin', label: 'y = sin x (x in °)', f: (x) => Math.sin(x * deg), x0: 0, x1: 90 },
  { id: 'exp', label: 'y = eˣ', f: Math.exp, x0: 0, x1: 1 },
  { id: 'custom', label: 'Custom expression…' },
];

// small safe expression parser: + − * / ^, unary minus, x, pi, e, functions
export function parseExpr(src) {
  const toks = src.replace(/\s+/g, '').match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[a-z_][a-z0-9_]*|[()+\-*/^,]/gi);
  if (!toks || toks.join('') !== src.replace(/\s+/g, '')) throw new Error('Unexpected character');
  let i = 0;
  const F = { sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, log: Math.log, ln: Math.log, log10: Math.log10, sqrt: Math.sqrt, abs: Math.abs, asin: Math.asin, acos: Math.acos, atan: Math.atan };
  const peek = () => toks[i], eat = (t) => { if (toks[i] !== t) throw new Error(`Expected ${t}`); i++; };
  const prim = () => {
    const t = toks[i++];
    if (t === undefined) throw new Error('Unexpected end');
    if (t === '(') { const v = expr(); eat(')'); return v; }
    if (t === '-') { const v = pow(); return (x) => -v(x); }
    if (t === '+') return pow();
    if (/^[\d.]/.test(t)) { const c = parseFloat(t); return () => c; }
    const n = t.toLowerCase();
    if (n === 'x') return (x) => x;
    if (n === 'pi') return () => Math.PI;
    if (n === 'e') return () => Math.E;
    if (F[n]) { eat('('); const a = expr(); eat(')'); return (x) => F[n](a(x)); }
    throw new Error(`Unknown name "${t}"`);
  };
  const pow = () => { const b = prim(); if (peek() === '^') { i++; const e = pow(); return (x) => Math.pow(b(x), e(x)); } return b; };
  const term = () => { let a = pow(); while (peek() === '*' || peek() === '/') { const o = toks[i++], b = pow(), l = a; a = o === '*' ? (x) => l(x) * b(x) : (x) => l(x) / b(x); } return a; };
  const expr = () => { let a = term(); while (peek() === '+' || peek() === '-') { const o = toks[i++], b = term(), l = a; a = o === '+' ? (x) => l(x) + b(x) : (x) => l(x) - b(x); } return a; };
  const f = expr();
  if (i !== toks.length) throw new Error('Unexpected input');
  return f;
}

function fgenApp(el, ctx) {
  const cur = rv('fgF', 'log10');
  el.innerHTML = `<p class="note">Four-bar whose output angle follows y = f(x) as the input crank turns, exact at three Chebyshev precision points (Freudenstein's equation).</p>
    <div class="fld"><label for="fgF">Function</label><select id="fgF">${FUNCS.map((f) => `<option value="${f.id}" ${f.id === cur ? 'selected' : ''}>${esc(f.label)}</option>`).join('')}</select></div>
    <div class="fld" id="fgCustomRow" hidden><label for="fgExpr">f(x) =</label><input type="text" id="fgExpr" value="${esc(rv('fgExpr', 'x^1.5'))}" spellcheck="false"></div>
    ${num('fgX0', 'x from', rv('fgX0', 1), '', 'any')}${num('fgX1', 'x to', rv('fgX1', 2), '', 'any')}
    ${num('fgT2', 'Input start θ₂', rv('fgT2', 45), '°', 1)}${num('fgR2', 'Input range Δθ₂', rv('fgR2', 60), '°', 1)}
    ${num('fgT4', 'Output start θ₄', rv('fgT4', 135), '°', 1)}${num('fgR4', 'Output range Δθ₄', rv('fgR4', 60), '°', 1)}
    ${num('fgD', 'Ground length d', rv('fgD', 100), 'mm', 1)}<div id="fgOut"></div>`;
  const out = el.querySelector('#fgOut');
  let result = null;
  const fsel = el.querySelector('#fgF');
  fsel.addEventListener('change', () => {
    remember.fgF = fsel.value;
    const f = FUNCS.find((q) => q.id === fsel.value);
    if (f.x0 !== undefined) { el.querySelector('#fgX0').value = f.x0; el.querySelector('#fgX1').value = f.x1; }
    draw();
  });
  const draw = () => {
    const fid = fsel.value;
    el.querySelector('#fgCustomRow').hidden = fid !== 'custom';
    let f;
    try {
      if (fid === 'custom') { remember.fgExpr = el.querySelector('#fgExpr').value; f = parseExpr(remember.fgExpr); } else f = FUNCS.find((q) => q.id === fid).f;
    } catch (e) { out.innerHTML = `<p class="note" style="color:var(--bad)">${esc(e.message)}</p>`; return; }
    const x0 = val(el, 'fgX0', 1), x1 = val(el, 'fgX1', 2), t2 = val(el, 'fgT2', 45) * deg, r2 = val(el, 'fgR2', 60) * deg, t4 = val(el, 'fgT4', 135) * deg, r4 = val(el, 'fgR4', 60) * deg, d = val(el, 'fgD', 100) / 1000;
    const y0 = f(x0), y1 = f(x1);
    if (!isFinite(y0) || !isFinite(y1) || y0 === y1) { out.innerHTML = `<p class="note" style="color:var(--bad)">f(x) must be finite and change over the range.</p>`; return; }
    const th2 = (x) => t2 + ((x - x0) / (x1 - x0)) * r2, th4 = (x) => t4 + ((f(x) - y0) / (y1 - y0)) * r4;
    const xs = [1, 2, 3].map((j) => (x0 + x1) / 2 - ((x1 - x0) / 2) * Math.cos(((2 * j - 1) * Math.PI) / 6));
    const s = E.freudenstein3(xs.map((x) => [th2(x), th4(x)]), d);
    if (!s || !(s.a > 0 && s.c > 0) || s.b > 20 * d) { result = null; out.innerHTML = `<p class="note" style="color:var(--bad)">No practical linkage for these angles${s ? ` (a = ${fmt(s.a * 1000)} mm, c = ${fmt(s.c * 1000)} mm)` : ''}. Try other start angles or ranges: output start near 90°–150° and ranges of 45°–90° usually work.</p>`; return; }
    // structural error across the range, on the branch through the precision points
    const open = [true, false].map((o) => Math.abs(Math.atan2(Math.sin(E.fourBarTheta4(s.a, s.b, s.c, s.d, th2(xs[1]), o) - th4(xs[1])), Math.cos(E.fourBarTheta4(s.a, s.b, s.c, s.d, th2(xs[1]), o) - th4(xs[1]))))).map((e, k) => [e, k]).sort((p, q) => p[0] - q[0])[0][1] === 0;
    let emax = 0;
    const errs = [];
    for (let q = 0; q <= 60; q++) {
      const x = x0 + ((x1 - x0) * q) / 60;
      const a4 = E.fourBarTheta4(s.a, s.b, s.c, s.d, th2(x), open);
      let e = Math.atan2(Math.sin(a4 - th4(x)), Math.cos(a4 - th4(x)));
      e = (e / r4) * (y1 - y0);
      errs.push([x, e]);
      emax = Math.max(emax, Math.abs(e));
    }
    result = { ...s, t2, r2, t4, open };
    const gr = E.grashof([s.a, s.b, s.c, s.d]);
    const W = 280, H = 90, ex = Math.max(emax, 1e-12);
    const path = errs.map(([x, e], q) => `${q ? 'L' : 'M'}${((x - x0) / (x1 - x0)) * W},${H / 2 - (e / ex) * (H / 2 - 6)}`).join('');
    out.innerHTML = `<div class="sec">Result</div><table class="kv"><tr><td>Crank a</td><td>${fmt(s.a * 1000)} mm</td></tr><tr><td>Coupler b</td><td>${fmt(s.b * 1000)} mm</td></tr><tr><td>Output c</td><td>${fmt(s.c * 1000)} mm</td></tr><tr><td>Ground d</td><td>${fmt(d * 1000)} mm</td></tr>
      <tr><td>Precision points x</td><td>${xs.map((x) => fmt(x, 4)).join(', ')}</td></tr><tr><td>Grashof</td><td>${gr.type}</td></tr>
      <tr class="hl"><td>Max structural error in y</td><td>${fmt(emax, 3)} (${fmt((100 * emax) / Math.abs(y1 - y0), 3)} % of span)</td></tr></table>
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;background:var(--panel2);border-radius:6px;margin-top:6px" role="img" aria-label="Structural error across the range"><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="var(--line)"/>${xs.map((x) => `<circle cx="${((x - x0) / (x1 - x0)) * W}" cy="${H / 2}" r="3" fill="var(--acc)"/>`).join('')}<path d="${path}" fill="none" stroke="var(--sel)" stroke-width="2"/></svg>
      <p class="note">Error is zero at the three precision points (orange) and largest between them.</p>
      <div class="row"><button class="btn p" id="fgMake">Create this linkage</button></div>`;
    out.querySelector('#fgMake').onclick = () => ctx.createFourBar({ a: result.a, b: result.b, c: result.c, d: result.d, theta2: result.t2, open: result.open, name: 'Function generator', law: { type: 'cycle', stroke: result.r2, tRise: 1, tDwell1: 0.2, tReturn: 1, tDwell2: 0.2 } });
  };
  el.addEventListener('input', (e) => { if (e.target !== fsel) draw(); });
  draw();
}

// ------------------------------------------------ synthesis: crank-rocker with time ratio
function crankApp(el, ctx) {
  el.innerHTML = `<p class="note">Crank-rocker that swings its rocker through ψ with a given time ratio (quick return). The crank pivot is chosen to give the best transmission angle.</p>
    ${num('crC', 'Rocker length c', rv('crC', 80), 'mm', 1)}${num('crPsi', 'Rocker swing ψ', rv('crPsi', 50), '°', 1)}${num('crQ', 'Time ratio Q', rv('crQ', 1.2), '', 0.05)}<div id="crOut"></div>`;
  const out = el.querySelector('#crOut');
  const draw = () => {
    const c = val(el, 'crC', 80) / 1000, psi = val(el, 'crPsi', 50) * deg, Q = Math.max(1, val(el, 'crQ', 1.2));
    const r = E.synthCrankRocker(c, psi, Q);
    if (!r) { out.innerHTML = `<p class="note" style="color:var(--bad)">No Grashof crank-rocker found. Reduce the swing or the time ratio.</p>`; return; }
    out.innerHTML = `<div class="sec">Result</div><table class="kv"><tr><td>Crank a</td><td>${fmt(r.a * 1000)} mm</td></tr><tr><td>Coupler b</td><td>${fmt(r.b * 1000)} mm</td></tr><tr><td>Rocker c</td><td>${fmt(r.c * 1000)} mm</td></tr><tr><td>Ground d</td><td>${fmt(r.d * 1000)} mm</td></tr>
      <tr class="hl"><td>Minimum transmission angle</td><td>${fmt(r.muMin / deg, 3)}°</td></tr><tr><td>Imbalance angle α</td><td>${fmt((180 * (Q - 1)) / (Q + 1), 3)}°</td></tr></table>
      <div class="row"><button class="btn p" id="crMake">Create this linkage</button></div>`;
    out.querySelector('#crMake').onclick = () => ctx.createFourBar({ a: r.a, b: r.b, c: r.c, d: r.d, theta2: 1.1, open: true, name: 'Crank-rocker (Q ' + fmt(Q, 3) + ')', law: { type: 'speed', rate: 2 * Math.PI } });
  };
  el.addEventListener('input', draw);
  draw();
}

// ------------------------------------------------ report
function reportApp(el, ctx) {
  const md = ctx.report();
  el.innerHTML = `<p class="note">A plain-text engineering summary of the model and its results, for a lab report or a design review.</p>
    <div class="row"><button class="btn p" id="rpDl">Download .md</button><button class="btn" id="rpCopy">Copy</button></div>
    <pre style="white-space:pre-wrap;font:12px/1.5 var(--mono);background:var(--panel2);padding:10px;border-radius:6px;border:1px solid var(--line);margin-top:10px">${esc(md)}</pre>`;
  el.querySelector('#rpDl').onclick = () => ctx.saveFile(`${ctx.model.name || 'mechanism'} report.md`, md);
  el.querySelector('#rpCopy').onclick = () => ctx.copyText(md);
}

export const APPS = {
  motor: { title: 'Motor and actuator sizing', render: motorApp },
  flywheel: { title: 'Flywheel design', render: flywheelApp },
  strength: { title: 'Link stress and buckling', render: strengthApp },
  linkage: { title: 'Linkage check', render: linkageApp },
  fgen: { title: 'Function generator synthesis', render: fgenApp },
  crank: { title: 'Crank-rocker synthesis', render: crankApp },
  report: { title: 'Engineering report', render: reportApp },
};
