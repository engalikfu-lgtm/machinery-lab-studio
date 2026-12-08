// Machinery Lab — example library. Geometry in millimetres here, converted to metres.
const PALETTE = ['#7d8a98', '#3d7bd9', '#d9534f', '#3aa65a', '#8e5cd9', '#d99a2b', '#2fa3a3', '#c2577f', '#5b6ee1', '#6c8a3a'];

class B {
  constructor(name, desc) {
    this.m = { version: 1, name, description: desc, points: [], links: [], sliders: [], motors: [], gears: [], springs: [], forces: [], torques: [], gravity: { on: true, g: 9.81 }, sim: { auto: true, steps: 180, dynTEnd: 3, dynSteps: 600 }, view: { traces: [], vectors: [] } };
    this.c = 0;
  }
  pt(name, x, y, fixed = false, extra = {}) { const id = 'p' + (this.m.points.length + 1); this.m.points.push({ id, name, x: x / 1000, y: y / 1000, fixed, ...extra }); return id; }
  link(name, pts, o = {}) {
    const id = 'l' + (this.m.links.length + 1);
    this.m.links.push({ id, name, points: pts, color: o.color || PALETTE[this.c++ % PALETTE.length], material: o.material || 'al6061', width: (o.width || 10) / 1000, thick: (o.thick || 4) / 1000, massMode: 'auto' });
    return id;
  }
  slider(name, p, a, b) { const id = 's' + (this.m.sliders.length + 1); this.m.sliders.push({ id, name, point: p, a, b }); return id; }
  motor(name, a, b, link, law, o = {}) { const id = 'm' + (this.m.motors.length + 1); this.m.motors.push({ id, name, kind: 'rotary', a, b, link, law, mode: 'motion', torque: { type: 'dc', stall: 1, noLoad: 30 }, ...o }); return id; }
  linear(name, a, b, law, o = {}) { const id = 'm' + (this.m.motors.length + 1); this.m.motors.push({ id, name, kind: 'linear', a, b, law, mode: 'motion', torque: { F: 0 }, ...o }); return id; }
  gear(name, kind, linkA, linkB, NA, NB, o = {}) { const id = 'g' + (this.m.gears.length + 1); this.m.gears.push({ id, name, kind, linkA, linkB, NA, NB, carrier: o.carrier || null, axisA: o.axisA, axisB: o.axisB }); return id; }
  force(name, point, fx, fy) { const id = 'f' + (this.m.forces.length + 1); this.m.forces.push({ id, name, point, fx, fy }); return id; }
  spring(name, p1, p2, k, c = 0, L0 = null) { const id = 'k' + (this.m.springs.length + 1); this.m.springs.push({ id, name, p1, p2, k, c, L0 }); return id; }
  pos(id) { const p = this.m.points.find((q) => q.id === id); return [p.x * 1000, p.y * 1000]; }
}

// Intersection of circle (A, ra) and circle (B, rb); pick decides between the two solutions.
function cc(A, ra, B, rb, pick) {
  const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy);
  const a = (ra * ra - rb * rb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, ra * ra - a * a));
  const mx = A[0] + (a * dx) / d, my = A[1] + (a * dy) / d;
  const s1 = [mx - (h * dy) / d, my + (h * dx) / d], s2 = [mx + (h * dy) / d, my - (h * dx) / d];
  return pick(s1, s2) ? s1 : s2;
}
const up = (a, b) => a[1] > b[1], down = (a, b) => a[1] < b[1], left = (a, b) => a[0] < b[0], right = (a, b) => a[0] > b[0];
const rpm = (n) => (n * 2 * Math.PI) / 60, deg = Math.PI / 180;

export const LIBRARY = [
  {
    id: 'fourbar', title: 'Four-bar crank-rocker', tag: 'Linkages',
    text: 'Grashof crank-rocker with a coupler point. Trace the coupler curve, check transmission angle.',
    build() {
      const b = new B('Four-bar crank-rocker', 'Crank 30, coupler 100, rocker 70, ground 90 mm.');
      const t = 60 * deg;
      const O2 = b.pt('O2', 0, 0, true), O4 = b.pt('O4', 90, 0, true);
      const Ap = [30 * Math.cos(t), 30 * Math.sin(t)];
      const A = b.pt('A', ...Ap);
      const Bp = cc(Ap, 100, [90, 0], 70, up);
      const Bq = b.pt('B', ...Bp);
      const ux = (Bp[0] - Ap[0]) / 100, uy = (Bp[1] - Ap[1]) / 100;
      const Cp = b.pt('C', Ap[0] + 45 * ux - 38 * uy, Ap[1] + 45 * uy + 38 * ux);
      const crank = b.link('Crank', [O2, A], { color: '#d9534f', width: 10 });
      b.link('Coupler', [A, Bq, Cp], { color: '#3d7bd9', width: 10 });
      b.link('Rocker', [O4, Bq], { color: '#3aa65a', width: 10 });
      b.motor('Motor', O2, A, crank, { type: 'speed', rate: rpm(60) });
      b.m.view.traces = [Cp, Bq];
      b.m.view.vectors = [Cp];
      return b.m;
    },
  },
  {
    id: 'slidercrank', title: 'Slider-crank (engine)', tag: 'Linkages',
    text: 'Piston, connecting rod and crank with a piston mass. Inertia forces and crank torque at 600 rpm.',
    build() {
      const b = new B('Slider-crank engine', 'Crank 40, rod 140 mm, 0.4 kg piston, 600 rpm.');
      const t = 45 * deg;
      const O = b.pt('O', 0, 0, true);
      const Ap = [40 * Math.cos(t), 40 * Math.sin(t)];
      const A = b.pt('A', ...Ap);
      const xb = Ap[0] + Math.sqrt(140 ** 2 - Ap[1] ** 2);
      const Bq = b.pt('Piston pin', xb, 0, false, { mass: 0.4 });
      const M = b.pt('Rod middle', (Ap[0] + xb) / 2, Ap[1] / 2);
      const R1 = b.pt('Rail start', 60, 0, true), R2 = b.pt('Rail end', 230, 0, true);
      const crank = b.link('Crank', [O, A], { color: '#7d8a98', material: 'steel', width: 18, thick: 8 });
      b.link('Connecting rod', [A, Bq, M], { color: '#3d7bd9', material: 'steel', width: 14, thick: 8 });
      b.slider('Cylinder', Bq, R1, R2);
      b.motor('Crankshaft', O, A, crank, { type: 'speed', rate: rpm(600) });
      b.m.view.traces = [M];
      b.m.view.vectors = [Bq];
      return b.m;
    },
  },
  {
    id: 'shaper', title: 'Quick-return shaper', tag: 'Linkages',
    text: 'Crank-shaper (Whitworth type): slotted rocker drives a ram. Slow cutting stroke, fast return.',
    build() {
      const b = new B('Quick-return shaper', 'Crank 35 mm, rocker 200 mm, ram link 80 mm.');
      const t = 30 * deg;
      const O2 = b.pt('O2', 0, 0, true), O4 = b.pt('O4', 0, -100, true);
      const Ap = [35 * Math.cos(t), 35 * Math.sin(t)];
      const A = b.pt('Crank pin', ...Ap);
      const L = Math.hypot(Ap[0], Ap[1] + 100);
      const Bp = [(200 * Ap[0]) / L, -100 + (200 * (Ap[1] + 100)) / L];
      const Bq = b.pt('B', ...Bp);
      const Cp = [Bp[0] + Math.sqrt(80 ** 2 - (110 - Bp[1]) ** 2), 110];
      const C = b.pt('Ram', ...Cp, false, { mass: 1.5 });
      const R1 = b.pt('Ram guide L', -230, 110, true), R2 = b.pt('Ram guide R', 230, 110, true);
      const crank = b.link('Crank', [O2, A], { color: '#d9534f', material: 'steel', width: 14, thick: 6 });
      b.link('Slotted rocker', [O4, Bq], { color: '#7d8a98', material: 'steel', width: 16, thick: 6 });
      b.link('Ram link', [Bq, C], { color: '#3d7bd9', material: 'steel', width: 12, thick: 6 });
      b.slider('Crank block', A, O4, Bq);
      b.slider('Ram guide', C, R1, R2);
      b.motor('Drive', O2, A, crank, { type: 'speed', rate: rpm(40) });
      b.m.view.traces = [C];
      b.m.view.vectors = [C];
      return b.m;
    },
  },
  {
    id: 'gripper', title: 'Parallel-jaw gripper', tag: 'Robotics',
    text: 'Servo with a 1:1 gear pair driving two parallelogram fingers. 5 N grip load on each jaw; size the servo.',
    build() {
      const b = new B('Parallel-jaw gripper', 'Servo gear pair 20T:20T, parallelogram fingers, PLA parts, 5 N grip force per jaw.');
      const o = { material: 'pla', width: 8, thick: 5 };
      const GA = b.pt('Servo axis', -12, 0, true), GB = b.pt('Idler gear axis', 12, 0, true);
      const IL = b.pt('Left pivot', -12, 16, true), IR = b.pt('Right pivot', 12, 16, true);
      const JL1 = b.pt('JL1', -34, 38), JL2 = b.pt('JL2', -34, 54), TL = b.pt('Left tip', -22, 92);
      const JR1 = b.pt('JR1', 34, 38), JR2 = b.pt('JR2', 34, 54), TR = b.pt('Right tip', 22, 92);
      const armL = b.link('Left drive arm', [GA, JL1], { ...o, color: '#d9534f' });
      b.link('Left idler', [IL, JL2], { ...o, color: '#7d8a98' });
      b.link('Left jaw', [JL1, JL2, TL], { ...o, color: '#3d7bd9', width: 10 });
      const armR = b.link('Right drive arm', [GB, JR1], { ...o, color: '#d9534f' });
      b.link('Right idler', [IR, JR2], { ...o, color: '#7d8a98' });
      b.link('Right jaw', [JR1, JR2, TR], { ...o, color: '#3d7bd9', width: 10 });
      b.gear('Gear pair', 'external', armL, armR, 20, 20, { axisA: GA, axisB: GB });
      b.motor('Servo', GA, JL1, armL, { type: 'cycle', stroke: 22 * deg, reverse: true, tRise: 0.5, tDwell1: 0.4, tReturn: 0.5, tDwell2: 0.4 }, { torque: { type: 'dc', stall: 0.18, noLoad: 6 } });
      b.force('Grip load L', TL, -5, 0);
      b.force('Grip load R', TR, 5, 0);
      b.m.gravity.on = false;
      b.m.view.traces = [TL, TR];
      return b.m;
    },
  },
  {
    id: 'excavator', title: 'Excavator boom and stick', tag: 'Hydraulics',
    text: 'Two hydraulic cylinders lift a 300 kg load. Read cylinder forces and size the bores.',
    build() {
      const b = new B('Excavator arm', 'Boom 2 m and stick 1.4 m driven by two cylinders, 300 kg at the bucket.');
      const o = { material: 'steel', width: 120, thick: 50 };
      const O = b.pt('Boom foot', 0, 0, true), G1 = b.pt('Boom cyl. base', 450, -380, true);
      const Bc = b.pt('Boom cyl. eye', 800, 260), K = b.pt('Knee', 1850, 950), Sc = b.pt('Stick cyl. base', 1050, 820);
      const St = b.pt('Stick cyl. eye', 1950, 1350), Tip = b.pt('Bucket', 2250, -200, false, { mass: 300 });
      b.link('Boom', [O, K, Bc, Sc], { ...o, color: '#d99a2b' });
      b.link('Stick', [K, Tip, St], { ...o, color: '#d99a2b', width: 100 });
      b.linear('Boom cylinder', G1, Bc, { type: 'oscillate', amp: 0.14, freq: 0.2 });
      b.linear('Stick cylinder', Sc, St, { type: 'oscillate', amp: -0.12, freq: 0.2 });
      b.m.sim.steps = 200;
      b.m.view.traces = [Tip];
      return b.m;
    },
  },
  {
    id: 'jansen', title: 'Jansen walking leg', tag: 'Linkages',
    text: 'One-DOF eight-link leg using Theo Jansen’s proportions. The foot traces a flat-bottomed walking path.',
    build() {
      const b = new B('Jansen walking leg', 'Crank 15, a 38, l 7.8 … proportions in mm (×1).');
      const sc = 1.6, P = (v) => v * sc;
      const o = { material: 'acrylic', width: 5 * sc, thick: 3 };
      const O = [0, 0], F = [P(-38), P(-7.8)], t = 100 * deg;
      const C = [P(15) * Math.cos(t), P(15) * Math.sin(t)];
      const A = cc(C, P(50), F, P(41.5), up);
      const Bv = cc(C, P(61.9), F, P(39.3), down);
      const D = cc(A, P(55.8), F, P(40.1), left); // upper triangle: G–J2 = b, J2–J3 = e, G–J3 = d
      const E = cc(D, P(39.4), Bv, P(36.7), left);
      const Ft = cc(E, P(65.7), Bv, P(49), down);
      const iO = b.pt('Crank axle', ...O, true), iF = b.pt('Frame pivot', ...F, true);
      const iC = b.pt('Crank pin', ...C), iA = b.pt('A', ...A), iB = b.pt('B', ...Bv), iD = b.pt('D', ...D), iE = b.pt('E', ...E), iFt = b.pt('Foot', ...Ft);
      const crank = b.link('Crank m', [iO, iC], { ...o, color: '#d9534f' });
      b.link('Link j', [iC, iA], { ...o });
      b.link('Link k', [iC, iB], { ...o });
      b.link('Upper triangle b-e-d', [iF, iA, iD], { ...o, color: '#3d7bd9' });
      b.link('Link c', [iF, iB], { ...o });
      b.link('Link f', [iD, iE], { ...o });
      b.link('Leg triangle g-h-i', [iE, iB, iFt], { ...o, color: '#3aa65a' });
      b.motor('Crank motor', iO, iC, crank, { type: 'speed', rate: rpm(-30) });
      b.m.view.traces = [iFt];
      b.m.view.vectors = [iFt];
      return b.m;
    },
  },
  {
    id: 'hoeckens', title: 'Hoeckens straight-line', tag: 'Linkages',
    text: 'Chebyshev-family four-bar whose coupler point runs almost straight for part of the cycle.',
    build() {
      const b = new B('Hoeckens straight-line linkage', 'Crank 1, ground 2, rocker 2.5, coupler 2.5, point at 5 (×25 mm).');
      const k = 25, t = 200 * deg;
      const O2 = b.pt('O2', 0, 0, true), O4 = b.pt('O4', 2 * k, 0, true);
      const Ap = [k * Math.cos(t), k * Math.sin(t)];
      const Bp = cc(Ap, 2.5 * k, [2 * k, 0], 2.5 * k, up);
      const A = b.pt('A', ...Ap), Bq = b.pt('B', ...Bp), Pp = b.pt('P', Ap[0] + 2 * (Bp[0] - Ap[0]), Ap[1] + 2 * (Bp[1] - Ap[1]));
      const crank = b.link('Crank', [O2, A], { color: '#d9534f', width: 8 });
      b.link('Coupler', [A, Bq, Pp], { color: '#3d7bd9', width: 8 });
      b.link('Rocker', [O4, Bq], { color: '#3aa65a', width: 8 });
      b.motor('Motor', O2, A, crank, { type: 'speed', rate: rpm(30) });
      b.m.view.traces = [Pp];
      b.m.view.vectors = [Pp];
      return b.m;
    },
  },
  {
    id: 'planetary', title: 'Planetary gear set', tag: 'Gears',
    text: 'Sun 20T, planet 20T, fixed ring 60T. The carrier turns at a quarter of sun speed.',
    build() {
      const b = new B('Planetary gear set', 'Sun 20T drives planet 20T inside a fixed 60T ring; output on the carrier.');
      const S0 = b.pt('Centre', 0, 0, true), S1 = b.pt('Sun mark', 14, 0), C1 = b.pt('Planet axis', 0, 40), P1 = b.pt('Planet mark', 0, 54);
      const sun = b.link('Sun gear', [S0, S1], { color: '#d9534f', material: 'steel', width: 10 });
      const car = b.link('Carrier', [S0, C1], { color: '#7d8a98', material: 'steel', width: 12 });
      const pl = b.link('Planet gear', [C1, P1], { color: '#3d7bd9', material: 'steel', width: 8 });
      b.gear('Sun–planet', 'external', sun, pl, 20, 20, { carrier: car, axisA: S0, axisB: C1 });
      b.gear('Planet–ring', 'internal', pl, null, 20, 60, { carrier: car, axisA: C1, axisB: S0 });
      b.motor('Input', S0, S1, sun, { type: 'speed', rate: rpm(60) });
      b.m.sim.steps = 240;
      b.m.view.traces = [P1];
      return b.m;
    },
  },
  {
    id: 'pendulum', title: 'Double pendulum', tag: 'Dynamics',
    text: 'Two steel bars released from rest. Run Forward dynamics to watch the chaotic motion.',
    build() {
      const b = new B('Double pendulum', 'Two 150 mm steel bars, released horizontally. Use DYNAMICS → Simulate.');
      const O = b.pt('Pivot', 0, 0, true), A = b.pt('Elbow', 150, 0), T = b.pt('Tip', 280, 70);
      b.link('Upper bar', [O, A], { material: 'steel', width: 12, thick: 6, color: '#3d7bd9' });
      b.link('Lower bar', [A, T], { material: 'steel', width: 12, thick: 6, color: '#d9534f' });
      b.m.sim.dynTEnd = 6; b.m.sim.dynSteps = 900;
      b.m.view.traces = [T];
      b.m.startWorkspace = 'dynamics';
      return b.m;
    },
  },
];

// ---------------------------------------------------------------- educational library
const fb = (b, a, cpl, c, d, t2, open = true) => {
  const k1 = d / a, k2 = d / c, k3 = (a * a - cpl * cpl + c * c + d * d) / (2 * a * c);
  const A = Math.cos(t2) - k1 - k2 * Math.cos(t2) + k3, Bq = -2 * Math.sin(t2), C = k1 - (k2 + 1) * Math.cos(t2) + k3;
  const t4 = 2 * Math.atan2(-Bq + (open ? -1 : 1) * Math.sqrt(Math.max(0, Bq * Bq - 4 * A * C)), 2 * A);
  const O2 = b.pt('O2', 0, 0, true), O4 = b.pt('O4', d, 0, true);
  const Ap = b.pt('A', a * Math.cos(t2), a * Math.sin(t2)), Bp = b.pt('B', d + c * Math.cos(t4), c * Math.sin(t4));
  return { O2, O4, A: Ap, B: Bp, t4 };
};
const LEARN_EXTRA = [
  {
    id: 'draglink', cat: 'Four-bar classes', title: 'Drag link (double crank)',
    text: 'Ground is the shortest link, so both cranks turn all the way round.',
    concept: 'When the shortest link of a Grashof four-bar is the ground, both links pivoted to it can rotate fully. A constant input speed gives a varying output speed. That is why drag links appear in quick-return drives and in packaging machines.',
    tryThis: ['Plot the output link ω against input angle: the speed swings above and below the input speed.', 'Open ANALYSIS → Linkage check and confirm the class reads "double-crank".'],
    build() {
      const b = new B('Drag link', 'Ground 30, crank 60, coupler 80, output 70 mm.');
      const q = fb(b, 60, 80, 70, 30, 60 * deg);
      const cr = b.link('Input crank', [q.O2, q.A], { color: '#d9534f' }); b.link('Coupler', [q.A, q.B], { color: '#3d7bd9' }); b.link('Output crank', [q.O4, q.B], { color: '#3aa65a' });
      b.motor('Motor', q.O2, q.A, cr, { type: 'speed', rate: rpm(30) });
      b.m.view.traces = [q.B]; return b.m;
    },
    plot: (m) => [`ln:${m.links[2].id}:w`],
  },
  {
    id: 'doublerocker', cat: 'Four-bar classes', title: 'Grashof double-rocker',
    text: 'The coupler is the shortest link: it can rotate fully while both side links only rock.',
    concept: 'In a Grashof linkage whose shortest link is the coupler, neither grounded link can make a full turn. Both rock back and forth, while the coupler can spin relative to them. The input here is an oscillating actuator.',
    tryThis: ['Raise the motor amplitude in Properties until the solver reports a lock-up: that is the toggle limit.', 'Plot the coupler angle: it turns further than either rocker.'],
    build() {
      const b = new B('Grashof double-rocker', 'Coupler 30 (shortest), input 70, output 80, ground 90 mm.');
      const q = fb(b, 70, 30, 80, 90, 60 * deg); // centre of the input's 34°–86° travel
      const cr = b.link('Input rocker', [q.O2, q.A], { color: '#d9534f' }); b.link('Coupler', [q.A, q.B], { color: '#3d7bd9' }); b.link('Output rocker', [q.O4, q.B], { color: '#3aa65a' });
      b.motor('Actuator', q.O2, q.A, cr, { type: 'oscillate', amp: 20 * deg, freq: 0.5 });
      b.m.view.traces = [q.A, q.B]; return b.m;
    },
  },
  {
    id: 'triplerocker', cat: 'Four-bar classes', title: 'Non-Grashof triple rocker',
    text: 'S + L > P + Q: no link can make a full turn relative to any other.',
    concept: 'When the shortest plus longest links exceed the sum of the other two, every link can only rock. The input therefore needs an oscillating drive, and the mechanism has toggle positions at the ends of its travel.',
    tryThis: ['Check the Grashof numbers in ANALYSIS → Linkage check.', 'Switch the motor to "Constant speed" and see where the solver reports the lock-up.'],
    build() {
      const b = new B('Triple rocker', 'Input 50, coupler 80, output 60, ground 90 mm (non-Grashof).');
      const q = fb(b, 50, 80, 60, 90, 80 * deg);
      const cr = b.link('Input rocker', [q.O2, q.A], { color: '#d9534f' }); b.link('Coupler', [q.A, q.B], { color: '#3d7bd9' }); b.link('Output rocker', [q.O4, q.B], { color: '#3aa65a' });
      b.motor('Actuator', q.O2, q.A, cr, { type: 'oscillate', amp: 25 * deg, freq: 0.5 });
      b.m.view.traces = [q.A, q.B]; return b.m;
    },
  },
  {
    id: 'locomotive', cat: 'Four-bar classes', title: 'Locomotive drive (parallelograms)',
    text: 'Coupled wheels with quartered cranks: two parallelograms carry each other through dead centre.',
    concept: 'A parallelogram four-bar is a Grashof "change-point" case: twice per turn all its links line up, and the motion becomes undetermined there (it could fold into an anti-parallelogram). Locomotives couple several wheels with side rods and set the cranks on the two sides 90° apart, "quartering" them, so one side is always away from dead centre. The extra rods are redundant constraints; the solver handles them.',
    tryThis: ['Compare the Kutzbach count with the true DOF in Linkage check: the redundant rods make the count misleading.', 'Delete side rod B and run again: the solver stops at a dead-centre position.'],
    build() {
      const b = new B('Locomotive drive', 'Three wheels, cranks 30 mm, two side rods with the cranks set 90° apart (quartered).');
      const t = 50 * deg, r = 30, xs = [0, 80, 160];
      const W = xs.map((x, i) => b.pt('Wheel ' + (i + 1), x, 0, true));
      const Ca = xs.map((x, i) => b.pt('Pin ' + (i + 1) + 'a', x + r * Math.cos(t), r * Math.sin(t)));
      const Cb = xs.map((x, i) => b.pt('Pin ' + (i + 1) + 'b', x + r * Math.cos(t + Math.PI / 2), r * Math.sin(t + Math.PI / 2)));
      const wheels = xs.map((x, i) => b.link('Wheel ' + (i + 1) + ' cranks', [W[i], Ca[i], Cb[i]], { color: i ? '#7d8a98' : '#d9534f', material: 'steel' }));
      b.link('Side rod A', Ca, { color: '#3d7bd9', material: 'steel', width: 8 });
      b.link('Side rod B', Cb, { color: '#3aa65a', material: 'steel', width: 8 });
      b.motor('Driving wheel', W[0], Ca[0], wheels[0], { type: 'speed', rate: rpm(60) });
      b.m.view.traces = [Ca[1]]; return b.m;
    },
  },
  {
    id: 'oscyl', cat: 'Slider-crank inversions', title: 'Oscillating cylinder',
    text: 'Third inversion: the guide pivots on the ground and the rod slides through it.',
    concept: 'Fixing a different link of the slider-crank chain gives a different mechanism with the same relative motions. Here the sliding guide is pivoted to the frame, as in an oscillating steam engine or a tipping lorry body: the rod both rocks and slides.',
    tryThis: ['Plot the rod angle against the crank angle.', 'Open Linkage check: it is still one DOF with one slider joint.'],
    build() {
      const b = new B('Oscillating cylinder', 'Crank 30 mm, guide pivot 100 mm from the crank centre, rod 150 mm.');
      const t = 40 * deg;
      const O = b.pt('Crank centre', 0, 0, true), G = b.pt('Guide pivot', 100, 0, true);
      const Ap = [30 * Math.cos(t), 30 * Math.sin(t)], L = Math.hypot(100 - Ap[0], -Ap[1]);
      const A = b.pt('Crank pin', ...Ap), R = b.pt('Rod end', Ap[0] + (150 * (100 - Ap[0])) / L, Ap[1] + (150 * -Ap[1]) / L);
      const cr = b.link('Crank', [O, A], { color: '#d9534f' }); b.link('Rod', [A, R], { color: '#3d7bd9', width: 8 });
      b.slider('Guide', G, A, R);
      b.motor('Motor', O, A, cr, { type: 'speed', rate: rpm(30) });
      b.m.view.traces = [R]; return b.m;
    },
  },
  {
    id: 'whitworth', cat: 'Slider-crank inversions', title: 'Whitworth quick return',
    text: 'Crank longer than the pivot distance, so the slotted link turns fully and drives a ram.',
    concept: 'When the crank is longer than the distance between the two fixed pivots, the slotted link rotates fully but unevenly. The ram covers its working stroke slowly and returns fast. The time ratio depends only on geometry.',
    tryThis: ['Plot the ram x position: the forward and return strokes take different times.', 'Move the slotted-link pivot (O4) in DESIGN and watch the time ratio change.'],
    build() {
      const b = new B('Whitworth quick return', 'Crank 50, pivots 20 apart, slotted link 60, ram link 90 mm.');
      const t = 60 * deg;
      const O2 = b.pt('O2', 0, 0, true), O4 = b.pt('O4', 0, -20, true);
      const Ap = [50 * Math.cos(t), 50 * Math.sin(t)], L = Math.hypot(Ap[0], Ap[1] + 20);
      const A = b.pt('Crank pin', ...Ap), Bq = b.pt('B', (60 * Ap[0]) / L, -20 + (60 * (Ap[1] + 20)) / L);
      const by = b.pos(Bq);
      const C = b.pt('Ram', by[0] + Math.sqrt(90 ** 2 - (by[1] + 20) ** 2), -20, false, { mass: 1 });
      const R1 = b.pt('Ram guide L', -170, -20, true), R2 = b.pt('Ram guide R', 170, -20, true);
      const cr = b.link('Crank', [O2, A], { color: '#d9534f', material: 'steel' }); b.link('Slotted link', [O4, Bq], { color: '#7d8a98', material: 'steel', width: 14 }); b.link('Ram link', [Bq, C], { color: '#3d7bd9', material: 'steel' });
      b.slider('Crank block', A, O4, Bq); b.slider('Ram guide', C, R1, R2);
      b.motor('Drive', O2, A, cr, { type: 'speed', rate: rpm(30) });
      b.m.view.traces = [C]; return b.m;
    },
    plot: (m) => [`pt:${m.points.find((p) => p.name === 'Ram').id}:x`],
  },
  {
    id: 'scotch', cat: 'Slider-crank inversions', title: 'Scotch yoke',
    text: 'A crank pin in a slotted yoke: exact simple harmonic motion of the output.',
    concept: 'The crank pin slides in a slot cut across the yoke, and the yoke translates on its guides. The output position is exactly r·cos θ: pure simple harmonic motion with no connecting-rod effect. The cost is sliding wear in the slot.',
    tryThis: ['Plot the yoke x position and compare it with r·cos θ.', 'Compare its acceleration with the slider-crank example: no second harmonic.'],
    build() {
      const b = new B('Scotch yoke', 'Crank 40 mm, yoke guided on a horizontal rail.');
      const t = 30 * deg, ax = 40 * Math.cos(t);
      const O = b.pt('Crank centre', 0, 0, true), A = b.pt('Crank pin', ax, 40 * Math.sin(t));
      const Y1 = b.pt('Slot bottom', ax, -60), Y2 = b.pt('Slot top', ax, 60), Y3 = b.pt('Yoke guide 1', ax + 70, 0), Y4 = b.pt('Yoke guide 2', ax + 130, 0, false, { mass: 0.5 });
      const R1 = b.pt('Rail L', 40, 0, true), R2 = b.pt('Rail R', 260, 0, true);
      const cr = b.link('Crank', [O, A], { color: '#d9534f' });
      b.link('Yoke', [Y1, Y2, Y3, Y4], { color: '#3d7bd9', width: 10 });
      b.slider('Slot', A, Y1, Y2); b.slider('Guide 1', Y3, R1, R2); b.slider('Guide 2', Y4, R1, R2);
      b.motor('Motor', O, A, cr, { type: 'speed', rate: rpm(60) });
      b.m.view.vectors = [Y4]; return b.m;
    },
    plot: (m) => [`pt:${m.points.find((p) => p.name === 'Yoke guide 2').id}:x`],
  },
  {
    id: 'watt', cat: 'Straight-line linkages', title: "Watt's linkage",
    text: 'Two opposed levers and a short coupler: the coupler midpoint moves almost straight.',
    concept: 'James Watt used this to guide a steam-engine piston rod without a slide. The midpoint of the coupler traces a figure-of-eight whose central part is very nearly straight. Vehicle rear axles still use it today.',
    tryThis: ['Watch the trace: the middle stretch is close to a straight line.', 'Increase the oscillation amplitude to see the full figure-of-eight.'],
    build() {
      const b = new B("Watt's linkage", 'Levers 80 mm, coupler 40 mm, tracing point at the coupler midpoint.');
      const O1 = b.pt('O1', 0, 0, true), A = b.pt('A', 80, 0), Bq = b.pt('B', 80, 40), O2 = b.pt('O2', 160, 40, true), P = b.pt('P', 80, 20);
      const l1 = b.link('Left lever', [O1, A], { color: '#d9534f' }); b.link('Coupler', [A, Bq, P], { color: '#3d7bd9' }); b.link('Right lever', [O2, Bq], { color: '#3aa65a' });
      b.motor('Actuator', O1, A, l1, { type: 'oscillate', amp: 14 * deg, freq: 0.5 });
      b.m.view.traces = [P]; return b.m;
    },
  },
  {
    id: 'roberts', cat: 'Straight-line linkages', title: 'Roberts straight-line',
    text: 'Isosceles coupler whose apex runs nearly straight along the ground line.',
    concept: "Roberts' linkage has equal side links, a coupler half the ground length and a coupler triangle with its apex on the ground line. Over a useful range the apex stays very close to that line.",
    tryThis: ['Plot P y: it stays near zero over the middle of the stroke.', 'Compare with Chebyshev and Hoeckens: different trade-offs of length and accuracy.'],
    build() {
      const b = new B('Roberts straight-line', 'Ground 100, coupler 50, side links and triangle sides 60 mm.');
      const h = Math.sqrt(60 ** 2 - 25 ** 2);
      const O2 = b.pt('O2', 0, 0, true), O4 = b.pt('O4', 100, 0, true), A = b.pt('A', 25, h), Bq = b.pt('B', 75, h), P = b.pt('P', 50, 0);
      const l1 = b.link('Left link', [O2, A], { color: '#d9534f' }); b.link('Coupler triangle', [A, Bq, P], { color: '#3d7bd9' }); b.link('Right link', [O4, Bq], { color: '#3aa65a' });
      b.motor('Actuator', O2, A, l1, { type: 'oscillate', amp: 12 * deg, freq: 0.5 });
      b.m.view.traces = [P]; return b.m;
    },
    plot: (m) => [`pt:${m.points.find((p) => p.name === 'P').id}:y`],
  },
  {
    id: 'chebyshev', cat: 'Straight-line linkages', title: 'Chebyshev straight-line',
    text: 'Crossed four-bar (5 : 2 : 5 : 4) whose coupler midpoint moves nearly straight.',
    concept: "Chebyshev's crossed linkage uses side links 5, coupler 2 and ground 4. The coupler midpoint travels almost straight while the input swings. It is a cognate of Hoeckens' linkage: a different four-bar that traces the same curve.",
    tryThis: ['Plot P y over the swing: it stays nearly constant.', 'Load Hoeckens from the library and compare the traces.'],
    build() {
      const b = new B('Chebyshev straight-line', 'Side links 100, coupler 40, ground 80 mm (5:2:5:4).');
      const O2 = b.pt('O2', 0, 0, true), O4 = b.pt('O4', 80, 0, true), A = b.pt('A', 60, 80), Bq = b.pt('B', 20, 80), P = b.pt('P', 40, 80);
      const l1 = b.link('Left link', [O2, A], { color: '#d9534f' }); b.link('Coupler', [A, Bq, P], { color: '#3d7bd9' }); b.link('Right link', [O4, Bq], { color: '#3aa65a' });
      b.motor('Actuator', O2, A, l1, { type: 'oscillate', amp: 14 * deg, freq: 0.5 });
      b.m.view.traces = [P]; return b.m;
    },
    plot: (m) => [`pt:${m.points.find((p) => p.name === 'P').id}:y`],
  },
  {
    id: 'peaucellier', cat: 'Straight-line linkages', title: 'Peaucellier–Lipkin inversor',
    text: 'Eight bars that turn a circle into an exactly straight line.',
    concept: 'The first linkage to draw an exactly straight line (1864). The rhombus and the two long links make the fixed pivot O, the input point C and the output P always collinear, with |OC|·|OP| constant: a geometric inversion. C moves on a circle through O, so P moves on a straight line.',
    tryThis: ['Plot P x: it is constant to machine precision.', 'Change one rhombus side in DESIGN: the line becomes a curve.'],
    build() {
      const b = new B('Peaucellier–Lipkin', 'Input crank 30, long links 70, rhombus sides 40 mm: P runs on the line x = 55 mm.');
      const circ2 = (A, ra, Bv, rb) => { const p1 = cc(A, ra, Bv, rb, up), p2 = cc(A, ra, Bv, rb, (x, y) => !up(x, y)); return [p1, p2]; };
      const Q = [30, 0], phi = 88 * deg, Cp = [30 + 30 * Math.cos(phi), 30 * Math.sin(phi)];
      const [Ap, Bp] = circ2([0, 0], 70, Cp, 40);
      const Pp = (() => { const [s1, s2] = circ2(Ap, 40, Bp, 40); return Math.hypot(s1[0] - Cp[0], s1[1] - Cp[1]) > Math.hypot(s2[0] - Cp[0], s2[1] - Cp[1]) ? s1 : s2; })();
      const O = b.pt('O', 0, 0, true), Qp = b.pt('Q', ...Q, true), C = b.pt('C', ...Cp), A = b.pt('A', ...Ap), Bq = b.pt('B', ...Bp), P = b.pt('P', ...Pp);
      const cr = b.link('Input crank', [Qp, C], { color: '#d9534f' });
      b.link('Long link 1', [O, A], { color: '#7d8a98' }); b.link('Long link 2', [O, Bq], { color: '#7d8a98' });
      b.link('Rhombus 1', [C, A], { color: '#3d7bd9' }); b.link('Rhombus 2', [C, Bq], { color: '#3d7bd9' }); b.link('Rhombus 3', [A, P], { color: '#3aa65a' }); b.link('Rhombus 4', [Bq, P], { color: '#3aa65a' });
      b.motor('Input', Qp, C, cr, { type: 'oscillate', amp: 18 * deg, freq: 0.4 }); // keeps the rhombus away from folding flat
      b.m.view.traces = [P, C]; return b.m;
    },
    plot: (m) => [`pt:${m.points.find((p) => p.name === 'P').id}:x`],
  },
  {
    id: 'watt2', cat: 'Six-bars and multi-loop', title: 'Watt-II six-bar',
    text: 'Two four-bars in series: the first rocker is the input crank of the second.',
    concept: 'Six-bars come in two families: Watt (the two ternary links share a joint) and Stephenson (they do not). Watt-II is simply two four-bars in series, which multiplies the output swing or shapes the output motion beyond what one four-bar can do.',
    tryThis: ['Plot the final output angle against the input angle.', 'Use Linkage check: 6 bars, 7 revolute joints, one DOF.'],
    build() {
      const b = new B('Watt-II six-bar', 'Four-bar 25-90-70-90 feeding a second loop 40-80-60-90 mm.');
      const t0 = 60 * deg, q = fb(b, 25, 90, 70, 90, t0);
      const phi = -0.6, tin = q.t4 + phi;
      const k1 = 90 / 40, k2 = 90 / 60, k3 = (40 * 40 - 80 * 80 + 60 * 60 + 90 * 90) / (2 * 40 * 60);
      const A2 = Math.cos(tin) - k1 - k2 * Math.cos(tin) + k3, B2 = -2 * Math.sin(tin), C2 = k1 - (k2 + 1) * Math.cos(tin) + k3;
      const t6 = 2 * Math.atan2(-B2 - Math.sqrt(B2 * B2 - 4 * A2 * C2), 2 * A2);
      const E = b.pt('E', 90 + 40 * Math.cos(tin), 40 * Math.sin(tin)), O6 = b.pt('O6', 180, 0, true), F = b.pt('F', 180 + 60 * Math.cos(t6), 60 * Math.sin(t6));
      const cr = b.link('Input crank', [q.O2, q.A], { color: '#d9534f' }); b.link('Coupler 1', [q.A, q.B], { color: '#3d7bd9' });
      b.link('Ternary rocker', [q.O4, q.B, E], { color: '#7d8a98' }); b.link('Coupler 2', [E, F], { color: '#3d7bd9' }); b.link('Output rocker', [O6, F], { color: '#3aa65a' });
      b.motor('Motor', q.O2, q.A, cr, { type: 'speed', rate: rpm(30) });
      b.m.view.traces = [F]; return b.m;
    },
  },
  {
    id: 'stephenson', cat: 'Six-bars and multi-loop', title: 'Stephenson-III six-bar',
    text: 'A dyad hung from a four-bar coupler point: the classic route to dwell motions.',
    concept: 'In a Stephenson six-bar the two ternary links are not joined directly. Hanging a two-link dyad from a four-bar coupler point lets the output stop, or nearly stop, while the input keeps moving, wherever the coupler curve follows an arc centred on the dyad joint.',
    tryThis: ['Trace C (the coupler point) and D, and see how the dyad filters the coupler curve.', 'Plot the output link ω: look for intervals where it is nearly zero.'],
    build() {
      const b = new B('Stephenson-III six-bar', 'Four-bar with coupler point C driving a dyad C–D–O6.');
      // proportions chosen by a search for the best-conditioned motion over a ±20° input swing
      const O2 = b.pt('O2', 0, 0, true), O4 = b.pt('O4', 93, 0, true), O6 = b.pt('O6', 25.5, -76.8, true);
      const A = b.pt('A', 18.7, 23.8), Bq = b.pt('B', 98, 65.7), C = b.pt('C', 56.1, 66.1), D = b.pt('D', 59.4, -29.5);
      const cr = b.link('Input', [O2, A], { color: '#d9534f' }); b.link('Coupler', [A, Bq, C], { color: '#3d7bd9' }); b.link('Rocker', [O4, Bq], { color: '#7d8a98' });
      b.link('Dyad link', [C, D], { color: '#8e5cd9' }); b.link('Output', [O6, D], { color: '#3aa65a' });
      b.motor('Actuator', O2, A, cr, { type: 'oscillate', amp: 20 * deg, freq: 0.5 });
      b.m.view.traces = [C, D]; return b.m;
    },
  },
  {
    id: 'fivebar', cat: 'Six-bars and multi-loop', title: 'Five-bar parallel robot',
    text: 'Two motors, two degrees of freedom: a planar parallel manipulator.',
    concept: 'A five-bar with both grounded links driven is a two-DOF parallel robot: the two motor angles set the end-effector position. Both motors sit on the frame, so the moving mass stays low. Its workspace is limited by singular poses where the distal links line up.',
    tryThis: ['Change one motor frequency so the end effector draws a Lissajous figure.', 'Plot both motor torques: they share the 0.2 kg payload load.'],
    build() {
      const b = new B('Five-bar robot', 'Base 60, proximal 50, distal 80 mm, 0.2 kg payload.');
      const t1 = 80 * deg, t2 = 100 * deg;
      const A1 = [50 * Math.cos(t1), 50 * Math.sin(t1)], B1 = [60 + 50 * Math.cos(t2), 50 * Math.sin(t2)];
      const Pp = cc(A1, 80, B1, 80, up);
      const O1 = b.pt('Base L', 0, 0, true), O2 = b.pt('Base R', 60, 0, true), A = b.pt('Elbow L', ...A1), Bq = b.pt('Elbow R', ...B1), P = b.pt('End effector', ...Pp, false, { mass: 0.2 });
      const la = b.link('Proximal L', [O1, A], { color: '#d9534f' }), lb = b.link('Proximal R', [O2, Bq], { color: '#d9534f' });
      b.link('Distal L', [A, P], { color: '#3d7bd9' }); b.link('Distal R', [Bq, P], { color: '#3d7bd9' });
      b.motor('Motor L', O1, A, la, { type: 'oscillate', amp: 20 * deg, freq: 0.5 });
      b.motor('Motor R', O2, Bq, lb, { type: 'oscillate', amp: -20 * deg, freq: 1 });
      b.m.view.traces = [P]; return b.m;
    },
  },
  {
    id: 'toggle', cat: 'Forces and advantage', title: 'Toggle clamp',
    text: 'Near toggle, a small input torque holds a large output force.',
    concept: 'When the crank and coupler of a four-bar approach a straight line (toggle), the output barely moves as the input turns. The ideal mechanical advantage, input speed over output speed, therefore grows without limit. Clamps, stone crushers and circuit breakers rely on this.',
    tryThis: ['Plot the motor torque: it falls towards zero at the end of the stroke while the 200 N clamp load stays.', 'Open Linkage check → mechanical advantage with the output arm selected.'],
    build() {
      const b = new B('Toggle clamp', 'Handle 40, link 60, clamp arm 50 mm on ground 80 mm, 200 N clamp load.');
      const a = 40, cpl = 60, c = 50, d = 80;
      const Bt = cc([0, 0], a + cpl, [d, 0], c, up), tg = Math.atan2(Bt[1], Bt[0]);
      const q = fb(b, a, cpl, c, d, tg + 40 * deg);
      const cr = b.link('Handle', [q.O2, q.A], { color: '#d9534f', material: 'steel' }); b.link('Toggle link', [q.A, q.B], { color: '#3d7bd9', material: 'steel' });
      const bp = b.pos(q.B), dir = Math.atan2(bp[1], bp[0] - d);
      const Tip = b.pt('Clamp tip', d + 90 * Math.cos(dir - 0.4), 90 * Math.sin(dir - 0.4));
      b.link('Clamp arm', [q.O4, q.B, Tip], { color: '#3aa65a', material: 'steel' });
      b.motor('Handle input', q.O2, q.A, cr, { type: 'poly5', stroke: -38.5 * deg, duration: 1 });
      b.force('Clamp reaction', Tip, 0, 200);
      b.m.gravity.on = false; b.m.sim = { ...b.m.sim, auto: false, tEnd: 1.2 };
      return b.m;
    },
    plot: (m) => [`mo:${m.motors[0].id}:eff`],
    ws: 'dynamics',
  },
];

export const LEARN_CATS = ['Four-bar classes', 'Slider-crank inversions', 'Straight-line linkages', 'Six-bars and multi-loop', 'Forces and advantage', 'Robotics and machines', 'Gears', 'Dynamics'];
const LIB_META = {
  fourbar: { cat: 'Four-bar classes', concept: 'The four-bar is the simplest closed-loop linkage with one degree of freedom. If S + L ≤ P + Q (shortest plus longest no more than the other two), at least one link turns fully. With the shortest link as the crank you get a crank-rocker. The coupler point traces a coupler curve whose shape depends on all the link proportions.', tryThis: ['Drag C in DESIGN and watch the coupler curve change.', 'Open Linkage check for the transmission angle: keep it above about 40°.'] },
  slidercrank: { cat: 'Slider-crank inversions', concept: 'The slider-crank turns rotation into reciprocation. Its piston acceleration has a strong second harmonic, set by the ratio of crank to rod length. That ratio drives the inertia forces engine designers balance.', tryThis: ['Plot piston acceleration: the peaks at top and bottom dead centre differ.', 'Check crank torque and size the drive in ANALYSIS → Motor sizing.'] },
  shaper: { cat: 'Slider-crank inversions', concept: 'With the slotted link pivoted below the crank (crank shorter than the pivot distance), the slotted link only rocks. The crank spends more of each turn on the forward stroke than on the return, giving a slow cutting stroke and a quick return.', tryThis: ['Plot the ram x position over one turn and measure the two stroke times.', 'Look at Link stress: the slotted rocker carries the block contact force part-way along its length.'] },
  gripper: { cat: 'Robotics and machines', concept: 'A gear pair makes the two fingers move symmetrically. Parallelogram linkages keep the jaws parallel as they close. With a 5 N grip load on each jaw, inverse dynamics gives the servo torque the design needs.', tryThis: ['Go to ANALYSIS → Motor sizing and enter your servo’s stall torque in kg·cm.', 'Change the jaw material or width and check Link stress.'] },
  excavator: { cat: 'Robotics and machines', concept: 'Two hydraulic cylinders drive two links in series: a two-DOF serial arm driven by linear actuators. The cylinder force needed depends strongly on posture, because the cylinder lever arm about each pivot changes as the arm moves.', tryThis: ['Size the bores at 160 bar in Motor sizing.', 'Plot both cylinder forces: compare their peaks to the 300 kg × g load.'] },
  jansen: { cat: 'Robotics and machines', concept: "Theo Jansen's eight-link leg turns a crank rotation into a foot path with a long, flat ground-contact phase and a lifted return. That is why it walks smoothly on sand. Its proportions came from a computer search.", tryThis: ['Plot Foot y: notice the flat bottom of the trace.', 'Change one link length in DESIGN by a few millimetres and watch the gait degrade.'] },
  hoeckens: { cat: 'Straight-line linkages', concept: 'Part of the coupler curve is almost a straight line, and along that part the point moves at nearly constant speed. That makes it useful for film transport and walking robots.', tryThis: ['Plot P speed: find the region where it is nearly constant.', 'Compare with the Chebyshev linkage: they are cognates and trace the same curve.'] },
  planetary: { cat: 'Gears', concept: 'In an epicyclic train the planet axis moves with the carrier. Willis’ equation relates the speeds relative to the carrier. With the ring fixed, the carrier turns at N_sun / (N_sun + N_ring) of sun speed, a large ratio in a small space.', tryThis: ['Plot the carrier ω and check the ratio 20/80.', 'Edit the gear pairs: make the carrier the input and let the ring turn.'] },
  pendulum: { cat: 'Dynamics', concept: 'Two pendulums in series form a chaotic system: tiny changes in the start pose lead to completely different motions. Forward dynamics integrates the equations of motion, and total energy stays constant, which checks the integration.', tryThis: ['Run Energy check: the drift is tiny compared with the kinetic energy.', 'Drag the tip in MOTION, then press Simulate forces again: a new motion every time.'] },
};
export const LEARN = [
  ...LIBRARY.map((e) => ({ ...e, ...LIB_META[e.id] })),
  ...LEARN_EXTRA,
].sort((a, b) => LEARN_CATS.indexOf(a.cat) - LEARN_CATS.indexOf(b.cat));

export const NEW_MODEL = () => ({ version: 1, name: 'Untitled mechanism', points: [], links: [], sliders: [], motors: [], gears: [], springs: [], forces: [], torques: [], gravity: { on: true, g: 9.81 }, sim: { auto: true, steps: 180, dynTEnd: 3, dynSteps: 600 }, view: { traces: [], vectors: [] } });
export { PALETTE, cc };
