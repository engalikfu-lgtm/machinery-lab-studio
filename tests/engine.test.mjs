// Validation of the solver against closed-form results. Run: node tests/engine.test.mjs
import * as E from '../app/engine.js';

let fails = 0, n = 0;
const check = (cond, msg, extra = '') => { n++; if (!cond) fails++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}${extra ? '   [' + extra + ']' : ''}`); };
const rel = (a, b) => Math.abs(a - b) / Math.max(1e-12, Math.abs(b));
const deg = Math.PI / 180;

// ------------------------------------------------ four-bar
function fourBar(a, b, c, d, t2, w, withMass = false) {
  const t4 = E.fourBarTheta4(a, b, c, d, t2, true);
  const A = [a * Math.cos(t2), a * Math.sin(t2)], B = [d + c * Math.cos(t4), c * Math.sin(t4)];
  const pts = [{ id: 'O2', x: 0, y: 0, fixed: true }, { id: 'A', x: A[0], y: A[1] }, { id: 'B', x: B[0], y: B[1] }, { id: 'O4', x: d, y: 0, fixed: true }];
  const mk = (id, p, rho = 2700) => {
    const P = p.map((q) => pts.find((x) => x.id === q)).map((q) => [q.x, q.y]);
    return { id, points: p, mass: withMass ? E.linkMassProps(P, 0.01, 0.005, rho) : null };
  };
  return {
    points: pts,
    links: [mk('crank', ['O2', 'A']), mk('coupler', ['A', 'B']), mk('rocker', ['O4', 'B'])],
    motors: [{ id: 'M', kind: 'rotary', a: 'O2', b: 'A', link: 'crank', law: { type: 'speed', rate: w } }],
    gravity: { on: withMass, g: 9.81 },
  };
}

{
  const [a, b, c, d] = [0.04, 0.12, 0.08, 0.1];
  const t20 = 60 * deg, w = 10;
  const sys = E.compile(fourBar(a, b, c, d, t20, w));
  const dof = E.dofInfo(sys);
  check(dof.mechDOF === 1 && dof.freeDOF === 0 && dof.redundant === 0, 'four-bar: 1 DOF, fully driven by the motor', JSON.stringify(dof));
  const run = E.runKinematics(sys, { tEnd: (2 * Math.PI) / w, steps: 360 });
  check(run.status.ok && run.frames.length === 361, 'four-bar: full crank revolution solved');
  let maxErr = 0, maxW = 0;
  const kB = sys.idx.get('B');
  for (let f = 1; f < run.frames.length - 1; f++) {
    const fr = run.frames[f];
    const t2 = t20 + w * fr.t;
    const t4 = E.fourBarTheta4(a, b, c, d, t2, true);
    const th4 = Math.atan2(fr.P[2 * kB + 1], fr.P[2 * kB] - d);
    maxErr = Math.max(maxErr, Math.abs(Math.atan2(Math.sin(th4 - t4), Math.cos(th4 - t4))));
    // ω4 from closed form by central difference
    const h = 1e-6;
    const w4 = ((E.fourBarTheta4(a, b, c, d, t2 + h * w, true) - E.fourBarTheta4(a, b, c, d, t2 - h * w, true)) / (2 * h));
    const rocker = sys.links[2];
    const kin = E.linkKinematics(rocker, fr.P, fr.V, fr.A);
    maxW = Math.max(maxW, Math.abs(kin.omega - w4) / (Math.abs(w4) + 1));
  }
  check(maxErr < 1e-9, 'four-bar: rocker angle matches Freudenstein closed form', `max err ${maxErr.toExponential(2)} rad`);
  check(maxW < 1e-6, 'four-bar: rocker angular velocity matches closed form', `max rel err ${maxW.toExponential(2)}`);
  // angular acceleration by second difference of the closed form
  let maxAl = 0;
  for (let f = 10; f < 350; f += 17) {
    const fr = run.frames[f], t2 = t20 + w * fr.t, h = 1e-4;
    const th = (x) => E.fourBarTheta4(a, b, c, d, x, true);
    const al4 = ((th(t2 + h) - 2 * th(t2) + th(t2 - h)) / (h * h)) * w * w;
    const kin = E.linkKinematics(sys.links[2], fr.P, fr.V, fr.A);
    maxAl = Math.max(maxAl, Math.abs(kin.alpha - al4) / (Math.abs(al4) + 10));
  }
  check(maxAl < 1e-4, 'four-bar: rocker angular acceleration matches closed form', `max rel err ${maxAl.toExponential(2)}`);
}

// ------------------------------------------------ slider-crank
{
  const r = 0.05, l = 0.2, w = 100, t0 = 30 * deg;
  const A = [r * Math.cos(t0), r * Math.sin(t0)];
  const xp = r * Math.cos(t0) + Math.sqrt(l * l - (r * Math.sin(t0)) ** 2);
  const model = {
    points: [{ id: 'O', x: 0, y: 0, fixed: true }, { id: 'A', x: A[0], y: A[1] }, { id: 'B', x: xp, y: 0 }, { id: 'R1', x: -0.1, y: 0, fixed: true }, { id: 'R2', x: 0.4, y: 0, fixed: true }],
    links: [{ id: 'crank', points: ['O', 'A'] }, { id: 'rod', points: ['A', 'B'] }],
    sliders: [{ id: 'S', point: 'B', a: 'R1', b: 'R2' }],
    motors: [{ id: 'M', kind: 'rotary', a: 'O', b: 'A', law: { type: 'speed', rate: w } }],
  };
  const sys = E.compile(model);
  const run = E.runKinematics(sys, { tEnd: (2 * Math.PI) / w, steps: 240 });
  const kB = sys.idx.get('B');
  let ex = 0, ev = 0, ea = 0;
  const X = (th) => r * Math.cos(th) + Math.sqrt(l * l - (r * Math.sin(th)) ** 2);
  for (const fr of run.frames) {
    const th = t0 + w * fr.t, h = 1e-4;
    ex = Math.max(ex, Math.abs(fr.P[2 * kB] - X(th)));
    const v = ((X(th + h) - X(th - h)) / (2 * h)) * w;
    const acc = ((X(th + h) - 2 * X(th) + X(th - h)) / (h * h)) * w * w;
    ev = Math.max(ev, Math.abs(fr.V[2 * kB] - v));
    ea = Math.max(ea, Math.abs(fr.A[2 * kB] - acc) / (r * w * w));
  }
  check(run.status.ok, 'slider-crank: full revolution solved');
  check(ex < 1e-10, 'slider-crank: piston position matches closed form', `${ex.toExponential(2)} m`);
  check(ev < 1e-6, 'slider-crank: piston velocity matches closed form', `${ev.toExponential(2)} m/s`);
  check(ea < 1e-5, 'slider-crank: piston acceleration matches closed form', `${ea.toExponential(2)} (rel to rω²)`);
}

// ------------------------------------------------ inverse dynamics: power balance and joint forces
{
  const w = 6;
  const sys = E.compile(fourBar(0.04, 0.12, 0.08, 0.1, 60 * deg, w, true));
  const run = E.runKinematics(sys, { tEnd: (2 * Math.PI) / w, steps: 720 });
  const dyn = run.frames.map((fr) => E.frameDynamics(sys, fr));
  let maxErr = 0, scale = 0;
  for (let f = 1; f < dyn.length - 1; f++) {
    const E1 = dyn[f + 1].KE + dyn[f + 1].PEg, E0 = dyn[f - 1].KE + dyn[f - 1].PEg;
    const dEdt = (E1 - E0) / (run.frames[f + 1].t - run.frames[f - 1].t);
    const Pin = dyn[f].power.M;
    maxErr = Math.max(maxErr, Math.abs(Pin - dEdt));
    scale = Math.max(scale, Math.abs(Pin));
  }
  check(maxErr / scale < 2e-4, 'inverse dynamics: motor power = d(KE+PE)/dt over the cycle', `max err ${(maxErr / scale).toExponential(2)} of peak power ${scale.toFixed(4)} W`);
  // Newton's law per link: Σ pin forces + gravity = m a_G ; Σ moments about G = I_G α
  let maxF = 0, maxM = 0, fsc = 0;
  for (let f = 0; f < run.frames.length; f += 37) {
    const fr = run.frames[f], dy = dyn[f];
    for (const l of sys.links) {
      const kin = E.linkKinematics(l, fr.P, fr.V, fr.A);
      let Fx = 0, Fy = -l.mass * 9.81, Mz = 0;
      for (const k of l.ks) {
        const F = dy.pin[`${l.id}@${sys.ids[k]}`];
        Fx += F[0]; Fy += F[1];
        Mz += (fr.P[2 * k] - kin.G[0]) * F[1] - (fr.P[2 * k + 1] - kin.G[1]) * F[0];
      }
      if (l.id === 'crank') Mz += dy.effort.M;
      maxF = Math.max(maxF, Math.hypot(Fx - l.mass * kin.aG[0], Fy - l.mass * kin.aG[1]));
      maxM = Math.max(maxM, Math.abs(Mz - l.IG * kin.alpha));
      fsc = Math.max(fsc, l.mass * 9.81);
    }
  }
  check(maxF / fsc < 1e-6, 'joint forces: ΣF = m·a_G on every link', `${(maxF / fsc).toExponential(2)}`);
  check(maxM < 1e-8, 'joint forces: ΣM_G = I_G·α on every link', `${maxM.toExponential(2)} N·m`);
}

// ------------------------------------------------ static pendulum and forward dynamics
{
  const L = 1, m = 1, th0 = 5 * deg; // small swing from vertical
  const model = {
    points: [{ id: 'O', x: 0, y: 0, fixed: true }, { id: 'P', x: L * Math.sin(th0), y: -L * Math.cos(th0) }],
    links: [{ id: 'bar', points: ['O', 'P'], mass: { m, IG: (m * L * L) / 12, cg: [(L / 2) * Math.sin(th0), (-L / 2) * Math.cos(th0)] } }],
    gravity: { on: true, g: 9.81 },
  };
  const sys = E.compile(model, { forward: true });
  const Tth = 2 * Math.PI * Math.sqrt(((m * L * L) / 3) / (m * 9.81 * L / 2));
  const run = E.runDynamics(sys, { tEnd: 2 * Tth, steps: 800, substeps: 4 });
  check(run.status.ok, 'forward dynamics: pendulum integrates', run.status.message);
  const kP = sys.idx.get('P');
  const xs = run.frames.map((f) => f.P[2 * kP]);
  const crossings = [];
  for (let i = 1; i < xs.length; i++) if (xs[i - 1] > 0 && xs[i] <= 0) crossings.push(run.frames[i - 1].t + (xs[i - 1] / (xs[i - 1] - xs[i])) * (run.frames[i].t - run.frames[i - 1].t));
  const Tsim = crossings[1] - crossings[0];
  const Texp = Tth * (1 + (th0 * th0) / 16); // finite-amplitude correction
  check(rel(Tsim, Texp) < 2e-3, 'forward dynamics: pendulum period matches theory', `sim ${Tsim.toFixed(5)} s, theory ${Texp.toFixed(5)} s`);
  const en = run.frames.map((f) => { const e = E.frameDynamics(E.compile(model), f); return e.KE + e.PEg; });
  const drift = Math.max(...en) - Math.min(...en);
  check(drift < 1e-5 * m * 9.81 * L, 'forward dynamics: energy conserved', `drift ${drift.toExponential(2)} J`);
  // static hanging: pivot reaction = m g
  const st = E.compile({ ...model, points: [{ id: 'O', x: 0, y: 0, fixed: true }, { id: 'P', x: 0, y: -L }], links: [{ id: 'bar', points: ['O', 'P'], mass: { m, IG: m / 12, cg: [0, -L / 2] } }] });
  const fr = { t: 0, P: st.P0, V: new Float64Array(4), A: new Float64Array(4) };
  const dy = E.frameDynamics(st, fr);
  check(Math.abs(dy.ground.O[1] - m * 9.81) < 1e-9 && Math.abs(dy.ground.O[0]) < 1e-9, 'statics: hanging bar pivot reaction = m·g', dy.ground.O.map((v) => v.toFixed(6)).join(', '));
}

// ------------------------------------------------ DC-motor-driven crank (forward dynamics with a torque-mode motor)
{
  const model = fourBar(0.04, 0.12, 0.08, 0.1, 60 * deg, 0, true);
  model.gravity.on = false;
  model.motors[0] = { id: 'M', kind: 'rotary', a: 'O2', b: 'A', link: 'crank', mode: 'torque', torque: { type: 'dc', stall: 0.2, noLoad: 30 } };
  const sys = E.compile(model, { forward: true });
  const run = E.runDynamics(sys, { tEnd: 3, steps: 300, substeps: 4 });
  check(run.status.ok, 'forward dynamics: DC motor spins up a four-bar', run.status.message);
  const last = run.frames[run.frames.length - 1];
  const w = E.linkKinematics(sys.links[0], last.P, last.V).omega;
  check(w > 20 && w < 31, 'DC motor: approaches no-load speed (30 rad/s) without friction', `ω = ${w.toFixed(2)} rad/s`);
}

// ------------------------------------------------ DOF analysis
{
  const m = fourBar(0.04, 0.12, 0.08, 0.1, 60 * deg, 1);
  m.motors = [];
  let d = E.dofInfo(E.compile(m));
  check(d.mechDOF === 1, 'DOF: four-bar without motor has 1 DOF');
  // parallelogram with a redundant middle link
  const pg = {
    points: [{ id: 'A', x: 0, y: 0, fixed: true }, { id: 'B', x: 0.1, y: 0, fixed: true }, { id: 'C', x: 0.2, y: 0, fixed: true }, { id: 'D', x: 0.05, y: 0.08 }, { id: 'E', x: 0.15, y: 0.08 }, { id: 'F', x: 0.25, y: 0.08 }],
    links: [{ id: 'l1', points: ['A', 'D'] }, { id: 'l2', points: ['B', 'E'] }, { id: 'l3', points: ['C', 'F'] }, { id: 'top', points: ['D', 'E', 'F'] }],
  };
  d = E.dofInfo(E.compile(pg));
  check(d.mechDOF === 1 && d.redundant === 1, 'DOF: double parallelogram = 1 DOF with 1 redundant constraint', JSON.stringify(d));
  pg.motors = [{ id: 'M', kind: 'rotary', a: 'A', b: 'D', law: { type: 'speed', rate: 2 } }];
  const run = E.runKinematics(E.compile(pg), { tEnd: 1, steps: 60 });
  check(run.status.ok, 'redundant parallelogram still solves (min-norm Newton)');
}

// ------------------------------------------------ linear actuator + lock-up detection
{
  const model = {
    points: [{ id: 'O', x: 0, y: 0, fixed: true }, { id: 'T', x: 0.3, y: 0 }, { id: 'C', x: 0.1, y: -0.08, fixed: true }, { id: 'R', x: 0.15, y: 0 }],
    links: [{ id: 'boom', points: ['O', 'R', 'T'] }],
    motors: [{ id: 'cyl', kind: 'linear', a: 'C', b: 'R', law: { type: 'speed', rate: 0.05 } }],
  };
  const sys = E.compile(model);
  const run = E.runKinematics(sys, { tEnd: 1, steps: 100 });
  const kR = sys.idx.get('R'), kC = sys.idx.get('C');
  const L0 = Math.hypot(0.05, 0.08);
  let e = 0;
  for (const fr of run.frames) e = Math.max(e, Math.abs(Math.hypot(fr.P[2 * kR] - fr.P[2 * kC], fr.P[2 * kR + 1] - fr.P[2 * kC + 1]) - (L0 + 0.05 * fr.t)));
  check(run.status.ok && e < 1e-10, 'linear actuator: cylinder length follows its law', `${e.toExponential(2)} m`);
  // drive a crank-rocker's rocker past its limit → must report lock-up, not garbage
  const fb = fourBar(0.04, 0.12, 0.08, 0.1, 60 * deg, 0);
  fb.motors = [{ id: 'M', kind: 'rotary', a: 'O4', b: 'B', law: { type: 'speed', rate: 1 } }];
  const r2 = E.runKinematics(E.compile(fb), { tEnd: 6, steps: 600 });
  check(!r2.status.ok && /locks/.test(r2.status.message), 'lock-up: driving the rocker past its limit is detected', r2.status.message);
}

// ------------------------------------------------ synthesis
{
  // function generator y = log10(x), x ∈ [1,2], θ2: 45°→135°, θ4: 135°→225° (Chebyshev spacing)
  const x0 = 1, x1 = 2, t2a = 45 * deg, t2r = 90 * deg, t4a = 135 * deg, t4r = 90 * deg;
  const pairs = [1, 2, 3].map((j) => {
    const x = (x0 + x1) / 2 - ((x1 - x0) / 2) * Math.cos(((2 * j - 1) * Math.PI) / 6);
    const y = Math.log10(x);
    return [t2a + ((x - x0) / (x1 - x0)) * t2r, t4a + ((y - 0) / Math.log10(2)) * t4r];
  });
  const s = E.freudenstein3(pairs, 1);
  check(!!s, 'Freudenstein: three-point synthesis solved', s ? `a=${s.a.toFixed(4)} b=${s.b.toFixed(4)} c=${s.c.toFixed(4)} d=1` : '');
  if (s) {
    let err = 0;
    for (const [t2, t4] of pairs) {
      const r = [true, false].map((o) => E.fourBarTheta4(s.a, s.b, s.c, s.d, t2, o)).map((v) => Math.abs(Math.atan2(Math.sin(v - t4), Math.cos(v - t4))));
      err = Math.max(err, Math.min(...r));
    }
    check(err < 1e-9, 'Freudenstein: linkage hits all three precision points', `${err.toExponential(2)} rad`);
  }
  const cr = E.synthCrankRocker(0.1, 45 * deg, 1.2);
  check(!!cr && cr.muMin > 30 * deg, 'crank-rocker synthesis: Grashof crank-rocker found with good transmission angle', cr ? `a=${cr.a.toFixed(4)} b=${cr.b.toFixed(4)} d=${cr.d.toFixed(4)} μmin=${(cr.muMin / deg).toFixed(1)}°` : '');
  if (cr) {
    // check swing angle and time ratio by simulating the closed form
    let mn = Infinity, mx = -Infinity;
    const phiG = Math.atan2(-cr.O2[1], -cr.O2[0]);
    for (let q = 0; q < 3600; q++) {
      const t2 = (q / 3600) * 2 * Math.PI;
      const t4 = E.fourBarTheta4(cr.a, cr.b, cr.c, cr.d, t2, true);
      if (isNaN(t4)) continue;
      mn = Math.min(mn, t4); mx = Math.max(mx, t4);
    }
    check(Math.abs((mx - mn) - 45 * deg) < 0.2 * deg, 'crank-rocker synthesis: rocker swing = 45°', `${((mx - mn) / deg).toFixed(2)}°`);
  }
}

// ------------------------------------------------ point mass on a slider-crank piston: power balance
{
  const r = 0.05, l = 0.2, w = 40, t0 = 30 * deg;
  const A = [r * Math.cos(t0), r * Math.sin(t0)];
  const xp = r * Math.cos(t0) + Math.sqrt(l * l - (r * Math.sin(t0)) ** 2);
  const model = {
    points: [{ id: 'O', x: 0, y: 0, fixed: true }, { id: 'A', x: A[0], y: A[1] }, { id: 'B', x: xp, y: 0, mass: 0.5 }, { id: 'R1', x: -0.1, y: 0, fixed: true }, { id: 'R2', x: 0.4, y: 0, fixed: true }],
    links: [{ id: 'crank', points: ['O', 'A'], mass: { m: 0.2, IG: 1e-4 } }, { id: 'rod', points: ['A', 'B'], mass: { m: 0.3, IG: 1e-3 } }],
    sliders: [{ id: 'S', point: 'B', a: 'R1', b: 'R2' }],
    motors: [{ id: 'M', kind: 'rotary', a: 'O', b: 'A', law: { type: 'speed', rate: w } }],
    gravity: { on: true, g: 9.81 },
  };
  const sys = E.compile(model);
  const run = E.runKinematics(sys, { tEnd: (2 * Math.PI) / w, steps: 720 });
  const dyn = run.frames.map((fr) => E.frameDynamics(sys, fr));
  let maxErr = 0, sc = 0;
  for (let f = 1; f < dyn.length - 1; f++) {
    const dE = (dyn[f + 1].KE + dyn[f + 1].PEg - dyn[f - 1].KE - dyn[f - 1].PEg) / (run.frames[f + 1].t - run.frames[f - 1].t);
    maxErr = Math.max(maxErr, Math.abs(dyn[f].power.M - dE)); sc = Math.max(sc, Math.abs(dyn[f].power.M));
  }
  check(maxErr / sc < 2e-4, 'point mass: slider-crank with piston mass keeps the power balance', `${(maxErr / sc).toExponential(2)}`);
  // piston pin, vertical: N − F_rod→pin... rod pulls the pin with −F(rod@B); N − F_y(rod@B) − m g = m a_y = 0
  const fr = run.frames[100], dy = dyn[100];
  const Frod = dy.pin['rod@B'];
  check(Math.abs(dy.slider.S - Frod[1] - 0.5 * 9.81) < 1e-6 * (Math.abs(Frod[1]) + 1), 'slider: rail normal force balances rod force and piston weight', `N=${dy.slider.S.toFixed(4)} N`);
}

// ------------------------------------------------ gears
{
  // external pair: 20T drives 40T → output turns at −1/2
  const model = {
    points: [{ id: 'A0', x: 0, y: 0, fixed: true }, { id: 'A1', x: 0.02, y: 0 }, { id: 'B0', x: 0.06, y: 0, fixed: true }, { id: 'B1', x: 0.06, y: 0.03 }],
    links: [{ id: 'gA', points: ['A0', 'A1'], mass: { m: 0.05, IG: 1e-5, cg: [0, 0] } }, { id: 'gB', points: ['B0', 'B1'], mass: { m: 0.2, IG: 2e-4, cg: [0.06, 0] } }],
    gears: [{ id: 'G', kind: 'external', linkA: 'gA', linkB: 'gB', NA: 20, NB: 40 }],
    motors: [{ id: 'M', kind: 'rotary', a: 'A0', b: 'A1', law: { type: 'speed', rate: 10 } }],
  };
  const sys = E.compile(model);
  check(E.dofInfo(sys).mechDOF === 1, 'gears: external pair has 1 DOF');
  const run = E.runKinematics(sys, { tEnd: 1.5, steps: 300 }); // > 2 revolutions of the input: tests unwrapping
  let e = 0, ew = 0;
  for (const fr of run.frames) {
    const k = E.linkKinematics(sys.links[1], fr.P, fr.V);
    const exp = Math.PI / 2 - 5 * fr.t;
    e = Math.max(e, Math.abs(Math.atan2(Math.sin(k.angle - exp), Math.cos(k.angle - exp))));
    ew = Math.max(ew, Math.abs(k.omega + 5));
  }
  check(run.status.ok && e < 1e-9 && ew < 1e-7, 'gears: 20T→40T output angle and speed = −½ input, through several turns', `${e.toExponential(2)} rad`);
  const dyn = run.frames.map((fr) => E.frameDynamics(sys, fr));
  // with constant speeds and centred masses: no torque needed
  check(Math.max(...dyn.map((d) => Math.abs(d.effort.M))) < 1e-9, 'gears: constant speed with balanced gears needs no torque');
  model.motors[0].law = { type: 'oscillate', amp: 1.2, freq: 1.5 };
  model.gravity = { on: true, g: 9.81 };
  model.links[1].mass.cg = [0.06, 0.015]; // unbalanced output gear
  const s2 = E.compile(model);
  const r2 = E.runKinematics(s2, { tEnd: 0.67, steps: 600 });
  const d2 = r2.frames.map((fr) => E.frameDynamics(s2, fr));
  let pe = 0, ps2 = 0;
  for (let f = 1; f < d2.length - 1; f++) {
    const dE = (d2[f + 1].KE + d2[f + 1].PEg - d2[f - 1].KE - d2[f - 1].PEg) / (r2.frames[f + 1].t - r2.frames[f - 1].t);
    pe = Math.max(pe, Math.abs(d2[f].power.M - dE)); ps2 = Math.max(ps2, Math.abs(d2[f].power.M));
  }
  check(pe / ps2 < 5e-4, 'gears: power balance through the mesh with inertia and gravity', `${(pe / ps2).toExponential(2)}`);
  // planetary: sun 20T, planet 20T, ring 60T fixed → carrier = sun·20/80
  const pl = {
    points: [{ id: 'S0', x: 0, y: 0, fixed: true }, { id: 'S1', x: 0.01, y: 0 }, { id: 'C1', x: 0.02, y: 0 }, { id: 'P1', x: 0.02, y: 0.01 }],
    links: [{ id: 'sun', points: ['S0', 'S1'] }, { id: 'carrier', points: ['S0', 'C1'] }, { id: 'planet', points: ['C1', 'P1'] }],
    gears: [
      { id: 'sp', kind: 'external', linkA: 'sun', linkB: 'planet', carrier: 'carrier', NA: 20, NB: 20 },
      { id: 'pr', kind: 'internal', linkA: 'planet', linkB: null, carrier: 'carrier', NA: 20, NB: 60 },
    ],
    motors: [{ id: 'M', kind: 'rotary', a: 'S0', b: 'S1', law: { type: 'speed', rate: 8 } }],
  };
  const ps = E.compile(pl);
  const d = E.dofInfo(ps);
  check(d.mechDOF === 1 && d.freeDOF === 0, 'planetary: sun–planet–ring set has 1 DOF', JSON.stringify(d));
  const pr = E.runKinematics(ps, { tEnd: 2, steps: 400 });
  let ec = 0;
  for (const fr of pr.frames) ec = Math.max(ec, Math.abs(E.linkKinematics(ps.links[1], fr.P, fr.V).omega - 2));
  check(pr.status.ok && ec < 1e-7, 'planetary: carrier turns at sun × 20/80', `ω_c err ${ec.toExponential(2)}`);
}

console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
