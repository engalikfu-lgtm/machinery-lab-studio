// Machinery Lab — application shell: state, workspaces, tools, panels, timeline, persistence.
import * as E from './engine.js';
import { createView2D } from './view2d.js';
import { createFlow } from './flow.js';
import { alphaWebMSupported, encodeWebM, encodePNGZip } from './video.js';
import { renderReport, reportTopic as topicOf } from './report.js';
import { buildLatex, makeZip, latexBundleName, LATEX_README } from './latex.js';
import { drawScene, fitCam, sceneBounds, gearBodies } from './draw2d.js';
import { THEMES, themeColor } from './theme.js';
import { createPlot, fmt, MATLAB_COLORS } from './plot.js';
import { LIBRARY, LEARN, LEARN_CATS, NEW_MODEL, PALETTE } from './library.js';
import { APPS, stressSummary, detectFourBar } from './apps.js';

{
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = (o) => JSON.parse(JSON.stringify(o));
const deg = Math.PI / 180, MM = 1000;
const r4 = (v) => +(+v).toFixed(4);
// Standalone builds: the desktop app (app://), GitHub Pages or a local server, where the browser can save and print directly.
const STANDALONE = location.protocol === 'app:' || location.protocol === 'file:' || /(^|\.)github\.io$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);
const claudeUse = (n) => { try { return window.claude && window.claude.use ? window.claude.use(n) : Promise.resolve(null); } catch { return Promise.resolve(null); } };
const LS = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } } };
const matOf = (id) => E.MATERIALS.find((m) => m.id === id) || E.MATERIALS[2];

// ---------------------------------------------------------------- icons
const ic = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const I = {
  link: ic('<circle cx="5.5" cy="17.5" r="2.5"/><circle cx="18.5" cy="6.5" r="2.5"/><path class="a" d="m7.4 15.9 9.2-7.8" stroke-width="2.4"/>'),
  plate: ic('<path class="a" d="M5 18 12 5l7 13z" stroke-width="1.8"/><circle cx="5" cy="18" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="19" cy="18" r="2"/>'),
  ground: ic('<circle cx="12" cy="6.5" r="2.6"/><path class="a" d="M10.4 8.6 7 15h10l-3.4-6.4"/><path d="M4 15h16M7.5 15l-2 3.5M12 15l-2 3.5M16.5 15l-2 3.5"/>'),
  slider: ic('<path d="M3 18h18M5.5 18 4 20.5M10 18l-1.5 2.5M14.5 18 13 20.5M19 18l-1.5 2.5"/><rect class="a" x="7" y="11" width="10" height="7" rx="1.2"/><circle cx="12" cy="14.5" r="1.4"/><path d="m12.6 13.2 3.9-8.7"/><circle cx="17" cy="3.6" r="1.2"/>'),
  cpoint: ic('<path d="M5 18h14" stroke-width="2.2"/><circle cx="5" cy="18" r="1.9"/><circle cx="19" cy="18" r="1.9"/><path class="a" d="M6.2 16.6 11 7.8M17.8 16.6 13 7.8" stroke-dasharray="2 2"/><circle class="a" cx="12" cy="6" r="2.4"/><path class="a" d="M19 3v4M17 5h4"/>'),
  select: ic('<path d="M5 3 18 12l-6 1.4L9 20z"/>'),
  merge: ic('<path d="M3.5 18.5 9.6 13.6M20.5 18.5l-6.1-4.9" stroke-width="2.2"/><circle class="a" cx="12" cy="12" r="3"/><circle cx="3.5" cy="18.5" r="1.6"/><circle cx="20.5" cy="18.5" r="1.6"/><path d="M8 4.5 10.5 7M16 4.5 13.5 7"/>'),
  del: ic('<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10 11v6M14 11v6"/>'),
  motor: ic('<circle class="a" cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="1.3"/><path d="M4.6 8.4a8.4 8.4 0 0 1 14.6-1.6"/><path d="m19.9 3.4-.6 3.8-3.7-1"/>'),
  linear: ic('<rect class="a" x="3" y="9" width="11" height="6" rx="1.5"/><path d="M14 12h6"/><circle cx="21" cy="12" r="1.5"/><circle cx="2.5" cy="12" r="1"/>'),
  gear: ic('<path class="a" d="M13.57 12.38 L13.73 12.99 L15.77 13.22 L15.77 14.38 L13.73 14.61 L13.57 15.22 L13.34 15.81 L14.86 17.20 L14.18 18.13 L12.39 17.11 L11.90 17.52 L11.37 17.86 L11.78 19.87 L10.68 20.23 L9.83 18.36 L9.20 18.40 L8.57 18.36 L7.72 20.23 L6.62 19.87 L7.03 17.86 L6.50 17.52 L6.01 17.11 L4.22 18.13 L3.54 17.20 L5.06 15.81 L4.83 15.22 L4.67 14.61 L2.63 14.38 L2.63 13.22 L4.67 12.99 L4.83 12.38 L5.06 11.79 L3.54 10.40 L4.22 9.47 L6.01 10.49 L6.50 10.08 L7.03 9.74 L6.62 7.73 L7.72 7.37 L8.57 9.24 L9.20 9.20 L9.83 9.24 L10.68 7.37 L11.78 7.73 L11.37 9.74 L11.90 10.08 L12.39 10.49 L14.18 9.47 L14.86 10.40 L13.34 11.79Z" stroke-width="1.3"/><circle cx="9.2" cy="13.8" r="1.5"/><path d="M20.21 5.34 L20.41 5.88 L22.06 6.04 L22.06 7.16 L20.41 7.32 L20.21 7.86 L19.92 8.35 L20.82 9.74 L19.94 10.44 L18.79 9.25 L18.25 9.43 L17.68 9.50 L17.16 11.08 L16.06 10.83 L16.27 9.18 L15.79 8.87 L15.38 8.47 L13.82 9.05 L13.33 8.03 L14.76 7.17 L14.70 6.60 L14.76 6.03 L13.33 5.17 L13.82 4.15 L15.38 4.73 L15.79 4.33 L16.27 4.02 L16.06 2.37 L17.16 2.12 L17.68 3.70 L18.25 3.77 L18.79 3.95 L19.94 2.76 L20.82 3.46 L19.92 4.85Z" stroke-width="1.3"/><circle cx="17.6" cy="6.6" r="1"/>'),
  spring: ic('<path class="a" d="M3 12h3l1.5-4 3 8 3-8 3 8 1.5-4h3"/>'),
  force: ic('<circle cx="6" cy="18" r="2"/><path class="a" d="M7.5 16.5 18 6M18 6h-5M18 6v5" stroke-width="2"/>'),
  torque: ic('<path d="M5 19 19 5" stroke-width="2.2"/><circle cx="12" cy="12" r="1.6"/><path class="a" d="M18.2 14.5a6.8 6.8 0 1 1-4.7-9.3" stroke-width="1.8"/><path class="a" d="m13.6 2.5.4 3-2.9.9" stroke-width="1.8"/>'),
  pmass: ic('<path d="M9.4 8.5a2.6 2.6 0 0 1 5.2 0"/><path class="a" d="M6.5 8.5h11l2.2 11.5H4.3z"/><text x="12" y="17.4" text-anchor="middle" font-size="5.6" font-weight="700" fill="currentColor" stroke="none" font-family="IBM Plex Sans, sans-serif">kg</text>'),
  library: ic('<path d="M4 4h4v16H4zM10 4h4v16h-4z"/><path class="a" d="m16 5 3.8-1 3 15.4-3.8 1z"/>'),
  import: ic('<path d="M4 15v4h16v-4"/><path class="a" d="M12 3v11M8 10l4 4 4-4"/>'),
  measure: ic('<path d="m3 17 14-14 4 4L7 21z"/><path class="a" d="m7 13 2 2M10 10l2 2M13 7l2 2"/>'),
  dof: ic('<circle cx="12" cy="12" r="8"/><path class="a" d="m8 12 3 3 5-6"/>'),
  run: ic('<circle cx="12" cy="12" r="9"/><path class="a" d="M10 8v8l6-4z" fill="currentColor"/>'),
  settings: ic('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle class="a" cx="16" cy="7" r="2"/><circle class="a" cx="10" cy="17" r="2"/>'),
  drag: ic('<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4a1.5 1.5 0 0 1 3 0v6.5M14 10.5V5.5a1.5 1.5 0 0 1 3 0V13"/><path class="a" d="M17 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.6-2.8L4 15.5a1.6 1.6 0 0 1 2.5-2L8 15"/>'),
  trace: ic('<path class="a" d="M3 15c3-8 7-10 9-6s6 4 9-3"/><circle cx="3" cy="15" r="1"/><circle cx="9" cy="8" r="1"/><circle cx="15" cy="13" r="1"/><circle cx="21" cy="6" r="1"/>'),
  vel: ic('<circle cx="6" cy="17" r="2.2"/><path class="a" d="M7.8 15.6 19 6.5M19 6.5h-5M19 6.5V11" stroke-width="2"/>'),
  acc: ic('<circle cx="6" cy="17" r="2.2"/><path class="a" d="M7.8 15.6 19 6.5M19 6.5h-5M19 6.5V11M12 6.2h-3.5M12 6.2v3.3" stroke-width="2"/>'),
  ic: ic('<circle class="a" cx="12" cy="12" r="5"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/>'),
  plot: ic('<path d="M4 4v16h16"/><path class="a" d="m7 15 4-5 3 3 5-7"/>'),
  csv: ic('<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 9.5h16M4 15h16M10 4v16"/><path class="a" d="M14 12h4"/>'),
  mass: ic('<path d="M12 4v16M5 20h14"/><path class="a" d="M3 8h6l-3 6zM15 8h6l-3 6z"/><path d="M6 8V6.5h12V8"/>'),
  gravity: ic('<path class="a" d="M12 3v14M7 12l5 5 5-5" stroke-width="2"/><path d="M5 21h14"/>'),
  inverse: ic('<path d="M4 18c4 0 4-12 8-12s4 12 8 12"/><path class="a" d="M12 6v12M9 15l3 3 3-3"/>'),
  forward: ic('<path class="a" d="M8 5v14l10-7z"/><path d="M3 8c1 1 1 3 0 4s-1 3 0 4"/>'),
  jforce: ic('<circle cx="12" cy="12" r="3"/><path class="a" d="M12 9V3M10 5l2-2 2 2M15 12h6M19 10l2 2-2 2"/>'),
  energy: ic('<path class="a" d="M13 3 6 13h5l-1 8 7-10h-5z"/>'),
  mSize: ic('<circle cx="9" cy="13" r="6"/><path class="a" d="m9 13 3.2-3.2" stroke-width="2"/><path d="M5.2 13h1.2M9 9.2v1.2"/><path class="a" d="M17 5h4M19 5v14M17 19h4"/>'),
  fly: ic('<circle class="a" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M12 3.5v6.5M12 14v6.5"/>'),
  beam: ic('<path class="a" d="M5 5h14M5 19h14M12 5v14" stroke-width="2.2"/>'),
  fourbar: ic('<circle cx="4" cy="19" r="1.6"/><circle cx="20" cy="19" r="1.6"/><circle cx="7" cy="9" r="1.6"/><circle cx="16" cy="6" r="1.6"/><path class="a" d="M4.6 17.5 6.6 10.5M8.5 8.5l6-2M16.6 7.4l3 10"/>'),
  fgen: ic('<path d="M4 20V4M4 20h16"/><path class="a" d="M5 18c4-1 6-4 8-8s4-5 6-5"/><circle cx="8" cy="16.7" r="1.2"/><circle cx="13" cy="10" r="1.2"/><circle cx="18" cy="5.6" r="1.2"/>'),
  crank: ic('<circle cx="6" cy="17" r="4"/><path class="a" d="M6 17l2.5-3M8.5 14l9-6M17.5 8l2 10"/><circle cx="19.5" cy="18" r="1.5"/>'),
  report: ic('<path d="M6 3h9l4 4v14H6z"/><path class="a" d="M9 12h7M9 16h7M9 8h3"/>'),
  ws: ic('<path d="M6 9l6 6 6-6"/>'),
  video: ic('<rect x="3" y="6" width="13" height="12" rx="1.5"/><path class="a" d="m16 10 5-3v10l-5-3z"/><path d="M3 9h13" stroke-dasharray="2 2"/>'),
};

// ---------------------------------------------------------------- state
const S = {
  model: null, ws: 'design', tool: 'select', toolState: {}, sel: null, hover: null, panel: null,
  undo: [], redo: [], sys: null, dof: null,
  sim: { valid: false, frames: [], status: { ok: true, message: '' }, mode: 'kin' }, simMode: 'kin',
  frame: 0, playing: false, speed: 1, loop: true, startPose: null,
  display: { trace: true, vel: true, acc: false, ic: false, jforce: true, labels: true, grid: true, snap: true },
  nav: null, plotKeys: null, xAxis: 't', lastTool: 'link', mouse: null,
};

// ---------------------------------------------------------------- view & plot
const vpEl = $('#vp');
const view = createView2D(vpEl);
const plot = createPlot($('#plot'), { onPick: (i) => setFrame(i) });
const labelsEl = $('#labels');
view.onRender = () => { updateLabels(); renderDims(); };

// ---------------------------------------------------------------- model helpers
const pById = (id) => S.model.points.find((p) => p.id === id);
const lById = (id) => S.model.links.find((l) => l.id === id);
const pName = (id) => pById(id)?.name || id;
const lName = (id) => (id ? lById(id)?.name || id : 'Ground');
function nid(prefix) {
  let n = 0;
  const all = [...S.model.points, ...S.model.links, ...S.model.sliders, ...S.model.motors, ...(S.model.gears || []), ...S.model.springs, ...S.model.forces, ...S.model.torques, ...(S.model.dims || [])];
  for (const o of all) { const m = new RegExp('^' + prefix + '(\\d+)$').exec(o.id); if (m) n = Math.max(n, +m[1]); }
  return prefix + (n + 1);
}
function nextName(base, arr) {
  let n = arr.length + 1;
  while (arr.some((o) => o.name === `${base} ${n}`)) n++;
  return `${base} ${n}`;
}
function nextPointName() {
  const used = new Set(S.model.points.map((p) => p.name));
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (const c of L) if (!used.has(c)) return c;
  let n = 1; while (used.has('P' + n)) n++;
  return 'P' + n;
}
function normalize(m) {
  for (const k of ['points', 'links', 'sliders', 'motors', 'gears', 'springs', 'forces', 'torques', 'dims']) m[k] = m[k] || [];
  m.gravity = m.gravity || { on: true, g: 9.81 };
  m.sim = { auto: true, steps: 180, tEnd: 2, dynTEnd: 3, dynSteps: 600, ...(m.sim || {}) };
  m.view = { traces: [], vectors: [], ...(m.view || {}) };
  for (const l of m.links) { l.material = l.material || 'al6061'; l.width = l.width || 0.01; l.thick = l.thick || 0.004; l.massMode = l.massMode || 'auto'; }
  for (const mo of m.motors) { mo.mode = mo.mode || 'motion'; mo.torque = mo.torque || (mo.kind === 'linear' ? { F: 0 } : { type: 'dc', stall: 1, noLoad: 30 }); mo.law = mo.law || { type: 'speed', rate: 2 * Math.PI }; }
  return m;
}
// Engine-ready copy: auto mass properties from material and section.
function prepared(m = S.model) {
  const p = clone(m);
  for (const l of p.links) {
    const pts = l.points.map((id) => p.points.find((q) => q.id === id)).filter(Boolean).map((q) => [q.x, q.y]);
    if (pts.length < 2) continue;
    if (l.massMode === 'manual' && l.mass) continue;
    l.mass = E.linkMassProps(pts, l.width, l.thick, matOf(l.material).rho);
  }
  return p;
}
function compileDesign(opts = {}) { return E.compile(prepared(), opts); }
function bounds(extra = []) {
  const xs = [], ys = [];
  for (const p of S.model.points) { xs.push(p.x); ys.push(p.y); }
  for (const [x, y] of extra) { xs.push(x); ys.push(y); }
  if (!xs.length) return [-0.1, -0.08, 0.1, 0.08];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
function charSize() { const b = bounds(); return Math.max(0.02, Math.hypot(b[2] - b[0], b[3] - b[1])); }

// ---------------------------------------------------------------- undo / commit
function snapshot() { return JSON.stringify(S.model); }
function pushUndo() { S.undo.push(snapshot()); if (S.undo.length > 120) S.undo.shift(); S.redo = []; }
function commit(fn, opts = {}) { pushUndo(); fn(S.model); modelChanged(opts); }
function undo() { if (!S.undo.length) return; S.redo.push(snapshot()); S.model = normalize(JSON.parse(S.undo.pop())); validateSel(); modelChanged(); toast('Undone'); }
function redo() { if (!S.redo.length) return; S.undo.push(snapshot()); S.model = normalize(JSON.parse(S.redo.pop())); validateSel(); modelChanged(); toast('Redone'); }
function validateSel() {
  if (S.sel && !findEntity(S.sel)) S.sel = null;
}
function findEntity(ref) {
  if (!ref) return null;
  const arr = { point: 'points', link: 'links', slider: 'sliders', motor: 'motors', gear: 'gears', spring: 'springs', force: 'forces', torque: 'torques', dim: 'dims' }[ref.type];
  return arr ? (S.model[arr] || []).find((o) => o.id === ref.id) : null;
}

let runTimer = 0;
function modelChanged({ light = false } = {}) {
  S.sys = compileDesign();
  S.dof = E.dofInfo(S.sys);
  S.sim = { valid: false, frames: [], status: { ok: true, message: '' }, mode: S.simMode };
  S.startPose = null;
  stopPlay();
  rebuildView();
  if (!light) {
    renderTree(); renderInspector(); updateUndoButtons();
    LS.set('machinerylab2.autosave', JSON.stringify({ model: S.model, ws: S.ws }));
    $('#docName').value = S.model.name || 'Untitled mechanism';
  }
  renderStatus();
  if (S.ws !== 'design') { clearTimeout(runTimer); runTimer = setTimeout(() => runSim(), light ? 250 : 60); } else showPose();
}
let gridSize = 0;
function rebuildView() {
  const cs = charSize() * MM;
  if (!gridSize || cs > gridSize * 2.5 || cs < gridSize / 2.5) { gridSize = cs; view.setTheme(themeDark(), Math.max(60, cs * 1.5)); }
  view.setModel(S.model, { ptIndex: S.sys.idx, scale: cs });
}

// ---------------------------------------------------------------- simulation
function autoPeriod() {
  const per = S.model.motors.map((m) => E.lawPeriod(m.law)).filter((v) => v > 0);
  return per.length ? Math.max(...per) : 2;
}
function runSim(mode = S.simMode) {
  S.simMode = mode;
  const t0 = performance.now();
  const pose = S.startPose;
  if (mode === 'fwd') {
    const sys = E.compile(prepared(), { forward: true, P0: pose || undefined });
    setStatus('Simulating forward dynamics…');
    const run = E.runDynamics(sys, { tEnd: +S.model.sim.dynTEnd || 3, steps: +S.model.sim.dynSteps || 600, substeps: 2, P0: pose || undefined });
    S.sim = { valid: true, frames: run.frames, status: run.status, mode: 'fwd', sys, dyn: null, cache: {} };
  } else {
    const sys = E.compile(prepared(), { P0: pose || undefined });
    if (!S.model.motors.length || !S.sys.links.length) {
      const P = Float64Array.from(pose || sys.P0);
      E.solvePosition(sys, P, 0);
      S.sim = { valid: true, frames: [{ t: 0, P, V: new Float64Array(P.length), A: new Float64Array(P.length), cond: 1 }], status: { ok: true, message: S.sys.links.length ? 'No motor yet: add a Motor (M) or Cylinder (C) to animate.' : '' }, mode: 'kin', sys, dyn: null, cache: {} };
    } else {
      const tEnd = S.model.sim.auto ? autoPeriod() : +S.model.sim.tEnd || 2;
      const run = E.runKinematics(sys, { tEnd, steps: Math.max(10, +S.model.sim.steps || 180), P0: pose || undefined });
      S.sim = { valid: true, frames: run.frames, status: run.status, mode: 'kin', sys, dyn: null, cache: {} };
    }
  }
  S.sim.ms = performance.now() - t0;
  S.frame = Math.min(S.frame, Math.max(0, S.sim.frames.length - 1));
  const sc = $('#scrub');
  sc.max = Math.max(0, S.sim.frames.length - 1);
  $('#tlMode').textContent = S.sim.mode === 'fwd' ? 'Forward dynamics' : 'Prescribed motion';
  computeTraces();
  vecScale = null;
  showPose();
  ensurePlotKeys();
  renderPlot();
  renderStatus();
  if (S.panel) renderInspector();
  const b = $('#banner');
  if (!S.sim.status.ok) { b.textContent = S.sim.status.message; b.style.display = 'block'; } else b.style.display = 'none';
}
function ensureSim() { if (!S.sim.valid) runSim(); }
function dynFrames() {
  ensureSim();
  if (!S.sim.dyn) S.sim.dyn = S.sim.frames.map((fr) => E.frameDynamics(S.sim.sys, fr));
  return S.sim.dyn;
}
function currentPose() {
  if (S.ws === 'design') return S.sys.P0;
  const fr = S.sim.frames[S.frame];
  return fr ? fr.P : S.sys.P0;
}
function setFrame(i) {
  if (!S.sim.frames.length) return;
  S.frame = Math.max(0, Math.min(S.sim.frames.length - 1, i));
  $('#scrub').value = S.frame;
  showPose();
  plot.cursor(S.frame);
}
let traceCache = [];
function computeTraces() {
  traceCache = [];
  const fr = S.sim.frames;
  if (fr.length < 2) return;
  const cols = [0xd95319, 0x0072bd, 0x7e2f8e, 0x77ac30, 0xedb120];
  (S.model.view.traces || []).forEach((id, n) => {
    const k = S.sim.sys.idx.get(id);
    if (k === undefined) return;
    traceCache.push({ color: cols[n % cols.length], pts: fr.map((f) => [f.P[2 * k], f.P[2 * k + 1]]) });
  });
}
let vecScale = null;
function showPose() {
  const P = currentPose();
  view.setPose(P);
  const inSim = S.ws !== 'design' && S.sim.valid;
  view.setTraces(inSim && S.display.trace ? traceCache : []);
  // vectors
  const vecs = [];
  const fr = inSim ? S.sim.frames[S.frame] : null;
  if (fr && (S.display.vel || S.display.acc)) {
    const ids = new Set(S.model.view.vectors || []);
    if (S.sel && S.sel.type === 'point') ids.add(S.sel.id);
    if (!vecScale) {
      vecScale = { v: 1e-12, a: 1e-12 };
      for (const f of S.sim.frames) for (const id of [...(S.model.view.vectors || []), ...S.model.points.map((p) => p.id)]) {
        const k = S.sim.sys.idx.get(id);
        if (k === undefined) continue;
        vecScale.v = Math.max(vecScale.v, Math.hypot(f.V[2 * k], f.V[2 * k + 1]));
        vecScale.a = Math.max(vecScale.a, Math.hypot(f.A[2 * k], f.A[2 * k + 1]));
      }
    }
    const L = charSize() * MM * 0.28;
    for (const id of ids) {
      const k = S.sim.sys.idx.get(id);
      if (k === undefined || pById(id)?.fixed) continue;
      const x = fr.P[2 * k], y = fr.P[2 * k + 1];
      if (S.display.vel) { const vx = fr.V[2 * k], vy = fr.V[2 * k + 1], v = Math.hypot(vx, vy); if (v > vecScale.v * 1e-3) vecs.push({ x, y, dx: vx, dy: vy, len: (v / vecScale.v) * L, color: 'vel' }); }
      if (S.display.acc) { const ax = fr.A[2 * k], ay = fr.A[2 * k + 1], a = Math.hypot(ax, ay); if (a > vecScale.a * 1e-3) vecs.push({ x, y, dx: ax, dy: ay, len: (a / vecScale.a) * L, color: 'acc' }); }
    }
  }
  // joint forces on the selected link, or ground reactions
  if (fr && S.display.jforce && (S.ws === 'dynamics' || S.ws === 'analysis')) {
    const dyn = dynFrames()[S.frame];
    const L = charSize() * MM * 0.25;
    let fmax = 1e-12;
    const list = [];
    if (S.sel && S.sel.type === 'link') {
      const l = S.sim.sys.links.find((q) => q.id === S.sel.id);
      if (l) for (const k of l.ks) { const F = dyn.pin[`${l.id}@${S.sim.sys.ids[k]}`]; if (F) list.push([k, F]); }
    } else {
      for (const [id, F] of Object.entries(dyn.ground)) list.push([S.sim.sys.idx.get(id), F]);
    }
    if (!S.sim.fmax) { S.sim.fmax = 1e-12; for (const d of dynFrames()) { for (const F of Object.values(d.pin)) S.sim.fmax = Math.max(S.sim.fmax, Math.hypot(F[0], F[1])); } }
    fmax = S.sim.fmax;
    for (const [k, F] of list) {
      const f = Math.hypot(F[0], F[1]);
      if (f < fmax * 1e-3) continue;
      const len = Math.max(0.08, f / fmax) * L;
      vecs.push({ x: fr.P[2 * k] - (F[0] / f) * len / MM, y: fr.P[2 * k + 1] - (F[1] / f) * len / MM, dx: F[0], dy: F[1], len, color: 'force' });
    }
  }
  view.setVectors(vecs);
  // instant centres
  const marks = [];
  if (fr && S.display.ic) {
    const lim = charSize() * 6, b = bounds();
    for (const l of S.sim.sys.links) {
      const kin = E.linkKinematics(l, fr.P, fr.V);
      if (Math.abs(kin.omega) < 1e-9) continue;
      const x = fr.P[2 * l.i] - fr.V[2 * l.i + 1] / kin.omega, y = fr.P[2 * l.i + 1] + fr.V[2 * l.i] / kin.omega;
      if (Math.abs(x - (b[0] + b[2]) / 2) < lim && Math.abs(y - (b[1] + b[3]) / 2) < lim) marks.push({ x, y });
    }
  }
  if (S.toolState.measure && S.toolState.measure.length === 2) {
    // keep measured points marked
  }
  view.setMarks(marks);
  updateTimelineReadout();
}

// ---------------------------------------------------------------- labels overlay
const measureCtx = document.createElement('canvas').getContext('2d');
function updateLabels() {
  if (!S.display.labels) { labelsEl.innerHTML = ''; return; }
  const P = currentPose(), W = vpEl.clientWidth, H = vpEl.clientHeight;
  measureCtx.font = '500 11px "IBM Plex Mono", monospace';
  const pts = [];
  for (const p of S.model.points) {
    const k = S.sys.idx.get(p.id);
    if (k === undefined) continue;
    const [x, y] = view.worldToScreen(P[2 * k], P[2 * k + 1]);
    if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
    const sel = S.sel && S.sel.type === 'point' && S.sel.id === p.id;
    pts.push({ p, x, y, w: measureCtx.measureText(p.name).width + 8, h: 17, pri: sel ? 0 : p.fixed ? 2 : 1 });
  }
  // joints are obstacles too; place selected first, moving points next, ground last
  const boxes = pts.map((q) => [q.x - 7, q.y - 7, q.x + 7, q.y + 7]);
  const hit = (b) => boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) || b[0] < 0 || b[1] < 0 || b[2] > W || b[3] > H;
  const html = [];
  pts.sort((a, b) => a.pri - b.pri);
  for (const q of pts) {
    const cands = [[9, -21], [9, 5], [-q.w - 9, -21], [-q.w - 9, 5], [-q.w / 2, -28], [-q.w / 2, 11], [14, -8], [-q.w - 14, -8]];
    let placed = null;
    for (const [dx, dy] of cands) { const b = [q.x + dx, q.y + dy, q.x + dx + q.w, q.y + dy + q.h]; if (!hit(b)) { placed = b; break; } }
    if (!placed && q.pri === 0) placed = [q.x + 9, q.y - 21, q.x + 9 + q.w, q.y - 4];
    if (!placed) continue; // no free spot: leave it out rather than overlap
    boxes.push(placed);
    html.push(`<div class="lbl${q.p.fixed ? ' dim' : ''}" style="left:${placed[0].toFixed(1)}px;top:${placed[1].toFixed(1)}px">${esc(q.p.name)}</div>`);
  }
  labelsEl.innerHTML = html.join('');
}

// ---------------------------------------------------------------- CAD dimensions (SVG overlay)
const dimsEl = $('#dims');
let dimHits = [];
function dimEnds(d, P) {
  const ka = S.sys.idx.get(d.p1), kb = S.sys.idx.get(d.p2);
  if (ka === undefined || kb === undefined) return null;
  return [[P[2 * ka], P[2 * ka + 1]], [P[2 * kb], P[2 * kb + 1]]];
}
// geometry in world units: dimension line q1→q2, value, and the two feet on the part
function dimGeom(d, P) {
  const e = dimEnds(d, P);
  if (!e) return null;
  const [a, b] = e;
  if (d.type === 'horizontal') { const y = Math.max(a[1], b[1]) * 0 + a[1] + d.off; return { a, b, q1: [a[0], y], q2: [b[0], y], val: Math.abs(b[0] - a[0]) }; }
  if (d.type === 'vertical') { const x = a[0] + d.off; return { a, b, q1: [x, a[1]], q2: [x, b[1]], val: Math.abs(b[1] - a[1]) }; }
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-12, n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  return { a, b, q1: [a[0] + n[0] * d.off, a[1] + n[1] * d.off], q2: [b[0] + n[0] * d.off, b[1] + n[1] * d.off], val: L };
}
function dimOffsetFor(p1, p2, type, w) {
  const P = currentPose(), e = dimEnds({ p1, p2 }, P);
  if (!e) return 0;
  const [a, b] = e;
  if (type === 'horizontal') return w[1] - a[1];
  if (type === 'vertical') return w[0] - a[0];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-12;
  return ((w[0] - a[0]) * -(b[1] - a[1]) + (w[1] - a[1]) * (b[0] - a[0])) / L;
}
function dimValue(d, P) { const g = dimGeom(d, P); return g ? g.val : NaN; }
function renderDims() {
  const P = currentPose();
  const list = [...(S.model.dims || [])];
  const st = S.toolState;
  if (S.tool === 'measure' && st.preview) list.push({ id: '_preview', ...st.preview });
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--dimc') ? 'var(--dimc)' : '#1d4ed8';
  let h = '';
  dimHits = [];
  for (const d of list) {
    const g = dimGeom(d, P);
    if (!g) continue;
    const S2 = (p) => view.worldToScreen(p[0], p[1]);
    const A = S2(g.a), B = S2(g.b), Q1 = S2(g.q1), Q2 = S2(g.q2);
    const sel = S.sel && S.sel.type === 'dim' && S.sel.id === d.id, prev = d.id === '_preview';
    const col = sel ? 'var(--sel)' : ink;
    // extension lines: start a small gap off the part, run 8 px past the dimension line
    const ext = (F, Q) => {
      const vx = Q[0] - F[0], vy = Q[1] - F[1], L = Math.hypot(vx, vy);
      if (L < 1) return '';
      const ux = vx / L, uy = vy / L;
      return `<line x1="${(F[0] + ux * 4).toFixed(1)}" y1="${(F[1] + uy * 4).toFixed(1)}" x2="${(Q[0] + ux * 8).toFixed(1)}" y2="${(Q[1] + uy * 8).toFixed(1)}"/>`;
    };
    const dx = Q2[0] - Q1[0], dy = Q2[1] - Q1[1], Lp = Math.hypot(dx, dy) || 1, ux = dx / Lp, uy = dy / Lp;
    const inside = Lp > 46;
    const ah = (P0, dirx, diry) => { const s = 9, w = 3.2; return `<path d="M${P0[0].toFixed(1)} ${P0[1].toFixed(1)}L${(P0[0] - dirx * s - diry * w).toFixed(1)} ${(P0[1] - diry * s + dirx * w).toFixed(1)}L${(P0[0] - dirx * s + diry * w).toFixed(1)} ${(P0[1] - diry * s - dirx * w).toFixed(1)}Z" fill="currentColor" stroke="none"/>`; };
    let line = `<line x1="${Q1[0].toFixed(1)}" y1="${Q1[1].toFixed(1)}" x2="${Q2[0].toFixed(1)}" y2="${Q2[1].toFixed(1)}"/>`;
    let arrows = inside ? ah(Q1, -ux, -uy) + ah(Q2, ux, uy) : ah(Q1, ux, uy) + ah(Q2, -ux, -uy);
    if (!inside) line += `<line x1="${(Q1[0] - ux * 18).toFixed(1)}" y1="${(Q1[1] - uy * 18).toFixed(1)}" x2="${Q1[0].toFixed(1)}" y2="${Q1[1].toFixed(1)}"/><line x1="${Q2[0].toFixed(1)}" y1="${Q2[1].toFixed(1)}" x2="${(Q2[0] + ux * 18).toFixed(1)}" y2="${(Q2[1] + uy * 18).toFixed(1)}"/>`;
    let ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (ang > 90) ang -= 180; if (ang <= -90) ang += 180;
    const mx = (Q1[0] + Q2[0]) / 2, my = (Q1[1] + Q2[1]) / 2;
    const txt = `${(g.val * MM).toFixed(2)}`;
    const tw = txt.length * 7 + 10;
    // text sits on the dimension line, on a small backing so the line reads as broken
    h += `<g style="color:${col}" stroke="currentColor" stroke-width="1" fill="none" opacity="${prev ? 0.75 : 1}">${ext(A, Q1)}${ext(B, Q2)}${line}${arrows}<g transform="translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${ang.toFixed(2)})"><rect x="${-tw / 2}" y="-9" width="${tw}" height="17" rx="2" fill="var(--panel)" stroke="none" opacity=".92"/><text x="0" y="4" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="500" fill="currentColor" stroke="none">${txt}</text></g></g>`;
    if (!prev) dimHits.push({ id: d.id, Q1, Q2, mx, my, tw });
  }
  dimsEl.innerHTML = h;
}

// ---------------------------------------------------------------- result channels
function channels() {
  if (S.sim.channels) return S.sim.channels;
  const ch = [];
  const sys = S.sim.sys, m = S.model;
  if (!sys) return ch;
  const add = (key, group, label, unit, dyn, f, angle = false) => ch.push({ key, group, label, unit, dyn, f, angle });
  for (const mo of m.motors) {
    const g = `Actuator · ${mo.name}`;
    if (mo.kind === 'linear') {
      add(`mo:${mo.id}:in`, g, `${mo.name} length`, 'mm', false, (i, fr) => motorInput(mo, fr) * MM);
      add(`mo:${mo.id}:rate`, g, `${mo.name} speed`, 'mm/s', false, (i) => driveRate(mo, i) * MM);
      add(`mo:${mo.id}:eff`, g, `${mo.name} force`, 'N', true, (i, fr, d) => effort(mo, d));
    } else {
      add(`mo:${mo.id}:in`, g, `${mo.name} angle`, '°', false, (i, fr) => motorInput(mo, fr) / deg, true);
      add(`mo:${mo.id}:rate`, g, `${mo.name} speed`, 'rpm', false, (i) => (driveRate(mo, i) * 60) / (2 * Math.PI));
      add(`mo:${mo.id}:eff`, g, `${mo.name} torque`, 'N·m', true, (i, fr, d) => effort(mo, d));
    }
    add(`mo:${mo.id}:pow`, g, `${mo.name} power`, 'W', true, (i, fr, d) => effort(mo, d) * driveRate(mo, i));
  }
  for (const p of m.points) {
    const k = sys.idx.get(p.id);
    if (k === undefined || sys.vmap[k] < 0) continue;
    const g = `Point · ${p.name}`;
    add(`pt:${p.id}:x`, g, `${p.name} x`, 'mm', false, (i, fr) => fr.P[2 * k] * MM);
    add(`pt:${p.id}:y`, g, `${p.name} y`, 'mm', false, (i, fr) => fr.P[2 * k + 1] * MM);
    add(`pt:${p.id}:v`, g, `${p.name} speed |v|`, 'mm/s', false, (i, fr) => Math.hypot(fr.V[2 * k], fr.V[2 * k + 1]) * MM);
    add(`pt:${p.id}:vx`, g, `${p.name} vx`, 'mm/s', false, (i, fr) => fr.V[2 * k] * MM);
    add(`pt:${p.id}:vy`, g, `${p.name} vy`, 'mm/s', false, (i, fr) => fr.V[2 * k + 1] * MM);
    add(`pt:${p.id}:a`, g, `${p.name} accel. |a|`, 'mm/s²', false, (i, fr) => Math.hypot(fr.A[2 * k], fr.A[2 * k + 1]) * MM);
    add(`pt:${p.id}:ax`, g, `${p.name} ax`, 'mm/s²', false, (i, fr) => fr.A[2 * k] * MM);
    add(`pt:${p.id}:ay`, g, `${p.name} ay`, 'mm/s²', false, (i, fr) => fr.A[2 * k + 1] * MM);
  }
  for (const l of sys.links) {
    const g = `Link · ${l.name}`;
    add(`ln:${l.id}:th`, g, `${l.name} angle`, '°', false, (i, fr) => E.linkKinematics(l, fr.P).angle / deg, true);
    add(`ln:${l.id}:w`, g, `${l.name} ω`, 'rad/s', false, (i, fr) => E.linkKinematics(l, fr.P, fr.V).omega);
    add(`ln:${l.id}:al`, g, `${l.name} α`, 'rad/s²', false, (i, fr) => E.linkKinematics(l, fr.P, fr.V, fr.A).alpha);
    for (const k of l.ks) {
      const pid = sys.ids[k];
      add(`pin:${l.id}@${pid}`, `Joint forces`, `Pin ${pName(pid)} on ${l.name}`, 'N', true, (i, fr, d) => { const F = d.pin[`${l.id}@${pid}`]; return F ? Math.hypot(F[0], F[1]) : NaN; });
    }
  }
  m.points.forEach((p, k) => {
    const ls = sys.links.filter((l) => l.ks.includes(k));
    if (ls.length >= 2) {
      const [l1, l2] = ls, o1 = l1.i === k ? l1.j : l1.i, o2 = l2.i === k ? l2.j : l2.i;
      add(`ja:${p.id}`, 'Joint angles', `Angle at ${p.name} (${l1.name}/${l2.name})`, '°', false, (i, fr) => {
        const u = [fr.P[2 * o1] - fr.P[2 * k], fr.P[2 * o1 + 1] - fr.P[2 * k + 1]], v = [fr.P[2 * o2] - fr.P[2 * k], fr.P[2 * o2 + 1] - fr.P[2 * k + 1]];
        return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1)))) / deg;
      });
    }
    if (p.fixed && ls.length) {
      add(`gr:${p.id}`, 'Ground reactions', `Reaction at ${p.name}`, 'N', true, (i, fr, d) => { const F = d.ground[p.id]; return F ? Math.hypot(F[0], F[1]) : NaN; });
      add(`grx:${p.id}`, 'Ground reactions', `Reaction at ${p.name} x`, 'N', true, (i, fr, d) => d.ground[p.id]?.[0] ?? NaN);
      add(`gry:${p.id}`, 'Ground reactions', `Reaction at ${p.name} y`, 'N', true, (i, fr, d) => d.ground[p.id]?.[1] ?? NaN);
    }
  });
  for (const s of m.sliders) add(`sl:${s.id}`, 'Sliders', `${s.name} normal force`, 'N', true, (i, fr, d) => d.slider[s.id]);
  for (const g of m.gears || []) add(`ge:${g.id}`, 'Gears', `${g.name} torque on ${lName(g.linkA)}`, 'N·m', true, (i, fr, d) => d.gear?.[g.id]);
  for (const s of m.springs) {
    const a = sys.idx.get(s.p1), b = sys.idx.get(s.p2);
    add(`sp:${s.id}:L`, 'Springs', `${s.name} length`, 'mm', false, (i, fr) => Math.hypot(fr.P[2 * b] - fr.P[2 * a], fr.P[2 * b + 1] - fr.P[2 * a + 1]) * MM);
    add(`sp:${s.id}:F`, 'Springs', `${s.name} tension`, 'N', true, (i, fr, d) => d.spring[s.id]);
  }
  for (const dd of m.dims || []) add(`dm:${dd.id}`, 'Dimensions', `${dd.name} (${pName(dd.p1)}–${pName(dd.p2)})`, 'mm', false, (i, fr) => dimValue(dd, fr.P) * MM);
  add('en:ke', 'Energy', 'Kinetic energy', 'J', true, (i, fr, d) => d.KE);
  add('en:pe', 'Energy', 'Potential energy', 'J', true, (i, fr, d) => d.PEg + d.PEs);
  add('en:tot', 'Energy', 'Total energy', 'J', true, (i, fr, d) => d.KE + d.PEg + d.PEs);
  add('sim:cond', 'Solver', 'Conditioning (0 = singular)', '', false, (i, fr) => fr.cond);
  S.sim.channels = ch;
  return ch;
}
function channelValues(key) {
  S.sim.cache = S.sim.cache || {};
  if (S.sim.cache[key]) return S.sim.cache[key];
  const c = channels().find((q) => q.key === key);
  if (!c) return null;
  const d = c.dyn ? dynFrames() : null;
  const vals = S.sim.frames.map((fr, i) => { try { return c.f(i, fr, d ? d[i] : null); } catch { return NaN; } });
  if (c.angle) for (let i = 1; i < vals.length; i++) { while (vals[i] - vals[i - 1] > 180) vals[i] -= 360; while (vals[i] - vals[i - 1] < -180) vals[i] += 360; }
  S.sim.cache[key] = vals;
  return vals;
}
function motorInput(mo, fr) {
  const sys = S.sim.sys, a = sys.idx.get(mo.a), b = sys.idx.get(mo.b);
  const dx = fr.P[2 * b] - fr.P[2 * a], dy = fr.P[2 * b + 1] - fr.P[2 * a + 1];
  return mo.kind === 'linear' ? Math.hypot(dx, dy) : Math.atan2(dy, dx);
}
function driveRate(mo, i) {
  const fr = S.sim.frames[i], sys = S.sim.sys, a = sys.idx.get(mo.a), b = sys.idx.get(mo.b);
  if (!fr || a === undefined) return NaN;
  const dx = fr.P[2 * b] - fr.P[2 * a], dy = fr.P[2 * b + 1] - fr.P[2 * a + 1], vx = fr.V[2 * b] - fr.V[2 * a], vy = fr.V[2 * b + 1] - fr.V[2 * a + 1];
  const L2 = dx * dx + dy * dy;
  return mo.kind === 'linear' ? (dx * vx + dy * vy) / Math.sqrt(L2) : (dx * vy - dy * vx) / L2;
}
function effort(mo, d) {
  if (d.effort[mo.id] !== undefined) return d.effort[mo.id];
  if (mo.kind === 'linear') return d.motorForce?.[mo.id] ?? NaN;
  return d.motorTorque?.[mo.id] ?? NaN;
}

// ---------------------------------------------------------------- plot panel
const COLORS = MATLAB_COLORS;
function defaultPlotKeys() {
  const m = S.model;
  if (S.sim.mode === 'fwd' && !m.motors.length) { const pid = (m.view.traces || [])[0]; return pid ? [`pt:${pid}:x`, `pt:${pid}:y`] : ['en:tot']; }
  if ((S.ws === 'dynamics' || S.ws === 'analysis') && m.motors.length) return [`mo:${m.motors[0].id}:eff`];
  const pid = (m.view.vectors || [])[0] || (m.view.traces || [])[0] || m.points.find((p) => !p.fixed)?.id;
  if (pid) return [`pt:${pid}:v`];
  return m.motors.length ? [`mo:${m.motors[0].id}:in`] : [];
}
function ensurePlotKeys() {
  const keys = new Set(channels().map((c) => c.key));
  if (!S.plotKeys || !S.plotKeys.length || S.plotKeys.some((k) => !keys.has(k))) S.plotKeys = defaultPlotKeys().filter((k) => keys.has(k));
  renderChanList();
}
function renderChanList() {
  const list = $('#chanList');
  const chs = channels();
  const groups = [...new Set(chs.map((c) => c.group))];
  const opts = (sel) => groups.map((g) => `<optgroup label="${esc(g)}">${chs.filter((c) => c.group === g).map((c) => `<option value="${esc(c.key)}" ${c.key === sel ? 'selected' : ''}>${esc(c.label)}${c.unit ? ' [' + esc(c.unit) + ']' : ''}</option>`).join('')}</optgroup>`).join('');
  list.innerHTML = (S.plotKeys || []).map((k, i) => `<div class="ch"><span class="dot" style="background:${COLORS[i % COLORS.length]}"></span><select data-i="${i}" aria-label="Curve ${i + 1}">${opts(k)}</select><button data-rm="${i}" title="Remove curve" aria-label="Remove curve">✕</button></div>`).join('') || `<p class="note">${S.model.motors.length ? 'Add a curve to plot a result.' : 'Add a motor to get results.'}</p>`;
  list.querySelectorAll('select').forEach((s) => s.addEventListener('change', () => { S.plotKeys[+s.dataset.i] = s.value; renderPlot(); }));
  list.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => { S.plotKeys.splice(+b.dataset.rm, 1); renderChanList(); renderPlot(); }));
}
function xValues() {
  const fr = S.sim.frames;
  if (S.xAxis === 'in' && S.model.motors.length) {
    const mo = S.model.motors[0];
    const v = channelValues(`mo:${mo.id}:in`);
    return { label: mo.kind === 'linear' ? `${mo.name} length` : `${mo.name} angle`, unit: mo.kind === 'linear' ? 'mm' : '°', values: v };
  }
  return { label: 'Time', unit: 's', values: fr.map((f) => f.t) };
}
function renderPlot() {
  if (!$('#res').classList.contains('open')) return;
  if (!S.sim.valid || S.sim.frames.length < 2) { plot.set({ x: { values: [] }, series: [], empty: S.ws === 'design' ? 'Switch to MOTION to compute results' : (S.sim.status.message || 'Add a motor to get results') }); return; }
  const chs = channels();
  const series = (S.plotKeys || []).map((k, i) => { const c = chs.find((q) => q.key === k); return c ? { label: c.label, unit: c.unit, color: COLORS[i % COLORS.length], values: channelValues(k) } : null; }).filter(Boolean);
  plot.set({ x: xValues(), series });
  plot.cursor(S.frame);
}
function setPlot(keys) {
  S.plotKeys = keys;
  openResults(true);
  renderChanList();
  renderPlot();
}
function openResults(open) {
  $('#res').classList.toggle('open', open);
  $('#bRes').classList.toggle('on', open);
  if (open) { ensureSim(); renderChanList(); renderPlot(); }
}

// ---------------------------------------------------------------- CSV
function csvOf(keys) {
  const chs = channels();
  const cols = [{ label: 'Time', unit: 's', values: S.sim.frames.map((f) => f.t) }, ...keys.map((k) => { const c = chs.find((q) => q.key === k); return c ? { label: c.label, unit: c.unit, values: channelValues(k) } : null; }).filter(Boolean)];
  const q = (s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = [cols.map((c) => q(`${c.label}${c.unit ? ' [' + c.unit + ']' : ''}`)).join(',')];
  for (let i = 0; i < S.sim.frames.length; i++) lines.push(cols.map((c) => (isFinite(c.values[i]) ? (+c.values[i].toPrecision(10)).toString() : '')).join(','));
  return lines.join('\r\n') + '\r\n';
}
function exportCsv(all) {
  ensureSim();
  if (S.sim.frames.length < 2) { toast('Run a motion first'); return; }
  const keys = all ? channels().map((c) => c.key) : S.plotKeys || [];
  saveFile(`${S.model.name || 'mechanism'} results.csv`, csvOf(keys));
}

// ---------------------------------------------------------------- picking
function screenPose(k, P) { return view.worldToScreen(P[2 * k], P[2 * k + 1]); }
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function pickAt(px, py, filter = null) {
  const P = currentPose(), sys = S.sys, mpx = view.pxPerMeter();
  const ok = (t) => !filter || filter.includes(t);
  let best = null;
  const consider = (type, id, d, tol, prio) => { if (d <= tol && ok(type)) { const sc = d - prio; if (!best || sc < best.sc) best = { type, id, d, sc }; } };
  for (const p of S.model.points) {
    const k = sys.idx.get(p.id); if (k === undefined) continue;
    const [x, y] = screenPose(k, P);
    consider('point', p.id, Math.hypot(px - x, py - y), 11, 6);
  }
  for (const mo of S.model.motors) {
    const a = sys.idx.get(mo.a), b = sys.idx.get(mo.b); if (a === undefined) continue;
    if (mo.kind === 'linear') { const A = screenPose(a, P), B = screenPose(b, P); consider('motor', mo.id, segDist([px, py], A, B), 7, 2); }
    else { const [x, y] = screenPose(a, P); const d = Math.hypot(px - x, py - y); if (d > 11) consider('motor', mo.id, Math.abs(d - 18), 7, 1); }
  }
  for (const s of S.model.springs) { const a = sys.idx.get(s.p1), b = sys.idx.get(s.p2); if (a === undefined) continue; consider('spring', s.id, segDist([px, py], screenPose(a, P), screenPose(b, P)), 7, 2); }
  for (const f of S.model.forces) {
    const k = sys.idx.get(f.point); if (k === undefined) continue;
    const [x, y] = screenPose(k, P), mag = Math.hypot(f.fx, f.fy) || 1, L = charSize() * 0.22 * mpx;
    consider('force', f.id, segDist([px, py], [x - (f.fx / mag) * L, y + (f.fy / mag) * L], [x, y]), 7, 2);
  }
  for (const s of S.model.sliders) { const k = sys.idx.get(s.point); if (k === undefined) continue; const [x, y] = screenPose(k, P); const d = Math.hypot(px - x, py - y); if (d > 10) consider('slider', s.id, Math.max(0, d - 10), 12, 0); }
  for (const l of S.model.links) {
    const ks = l.points.map((id) => sys.idx.get(id)).filter((k) => k !== undefined);
    if (ks.length < 2) continue;
    const pts = ks.map((k) => screenPose(k, P));
    const half = Math.max(5, ((l.width || 0.01) * mpx) / 2);
    let d = Infinity;
    for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) d = Math.min(d, segDist([px, py], pts[a], pts[b]));
    if (pts.length > 2) { // inside the plate polygon?
      let inside = false;
      for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) { const [xa, ya] = pts[a], [xb, yb] = pts[b]; if (ya > py !== yb > py && px < ((xb - xa) * (py - ya)) / (yb - ya) + xa) inside = !inside; }
      if (inside) d = Math.min(d, half * 0.5);
    }
    consider('link', l.id, d, half + 3, 0);
  }
  for (const h of dimHits) consider('dim', h.id, Math.min(Math.hypot(px - h.mx, py - h.my) - h.tw / 3, segDist([px, py], h.Q1, h.Q2)), 8, 3);
  for (const t of S.model.torques) {
    const l = sys.links.find((q) => q.id === t.link); if (!l) continue;
    const A = screenPose(l.i, P), B = screenPose(l.j, P);
    consider('torque', t.id, Math.hypot(px - (A[0] + B[0]) / 2, py - (A[1] + B[1]) / 2), 14, 3);
  }
  for (const g of S.model.gears || []) {
    const k = sys.idx.get(g.axisA); if (k === undefined) continue;
    const [x, y] = screenPose(k, P); consider('gear', g.id, Math.abs(Math.hypot(px - x, py - y) - 24), 8, -1);
  }
  return best;
}
function snapAt(px, py, alt, exclude = null) {
  const pk = pickAt(px, py, ['point']);
  if (pk && pk.id !== exclude) { const p = pById(pk.id); const k = S.sys.idx.get(pk.id); const P = currentPose(); return { x: P[2 * k], y: P[2 * k + 1], pid: pk.id, dx: p.x, dy: p.y }; }
  const w = view.screenToWorld(px, py);
  if (!w) return null;
  let [x, y] = w;
  if (S.display.snap && !alt && view.isFront()) { const g = view.gridStep / MM; x = Math.round(x / g) * g; y = Math.round(y / g) * g; }
  return { x: r4(x * MM) / MM, y: r4(y * MM) / MM, pid: null };
}

// ---------------------------------------------------------------- tools
const TOOLS = {
  select: { hint: 'Select: click a part to edit it. Drag a point to move it.' },
  link: { hint: '<b>Link</b>: click the first point, then the second. Clicks snap to points (making a joint) and the grid. Keeps chaining; Esc or right-click to stop.' },
  plate: { hint: '<b>Plate</b>: click three or more points of one rigid body, then press Enter or click the first point again.' },
  ground: { hint: '<b>Ground pivot</b>: click a point to fix it to the ground (click again to free it), or click empty space for a new pivot.' },
  cpoint: { hint: '<b>Point on link</b>: click a link, then click where the new point goes. It moves rigidly with that link (coupler points, attachment points).' },
  slider: { hint: '<b>Slider</b>: click the point that slides, then two points that define its guide (new points become fixed rails; points on a link make a slot).' },
  motor: { hint: '<b>Motor</b>: click a link near the pivot it turns about.' },
  linear: { hint: '<b>Cylinder</b>: click the two points the cylinder connects (they must be on different bodies).' },
  gear: { hint: '<b>Gear pair</b>: click the first gear’s link, then the second’s. Teeth and type are set in Properties.' },
  spring: { hint: '<b>Spring</b>: click the two points it connects.' },
  force: { hint: '<b>Force</b>: click the point it acts on.' },
  torque: { hint: '<b>Torque</b>: click the link it acts on.' },
  pmass: { hint: '<b>Point mass</b>: click a point to put a mass (payload, piston, bucket) on it.' },
  merge: { hint: '<b>Join points</b>: click the point to keep, then the point to merge into it. Two links then share a pin joint.' },
  delete: { hint: '<b>Delete</b>: click anything to remove it.' },
  measure: { hint: '<b>Dimension</b>: click two points, then move the mouse to pull the dimension off the part and click to place it. Press H, V or A while placing for horizontal, vertical or aligned.' },
  drag: { hint: '<b>Drag mechanism</b>: drag any moving point. The linkage follows its constraints and the motion restarts from the new pose.' },
};
function setTool(t) {
  if (!TOOLS[t]) t = 'select';
  S.tool = t; S.toolState = {};
  if (t !== 'select' && t !== 'drag') S.lastTool = t;
  view.setGhost(null);
  $('#hint').innerHTML = t === 'select' ? '' : TOOLS[t].hint;
  document.querySelectorAll('.rb[data-id]').forEach((b) => b.classList.toggle('on', b.dataset.id === t));
  vpEl.style.cursor = t === 'select' ? 'default' : 'crosshair';
}

function newPoint(m, x, y, fixed = false) {
  const id = nid('p');
  m.points.push({ id, name: nextPointName(), x, y, fixed });
  return id;
}
function ensurePoint(m, s, fixed = false) { return s.pid || newPoint(m, s.x, s.y, fixed); }
function defaultSection() {
  const L = charSize();
  const ls = S.model.links;
  if (ls.length) return { width: ls[ls.length - 1].width, thick: ls[ls.length - 1].thick, material: ls[ls.length - 1].material };
  return { width: Math.max(0.006, Math.min(0.03, L * 0.06)), thick: 0.004, material: 'al6061' };
}
function addLink(m, pts) {
  const id = nid('l'), sec = defaultSection();
  m.links.push({ id, name: nextName('Link', m.links), points: pts, color: PALETTE[m.links.length % PALETTE.length], ...sec, massMode: 'auto' });
  return id;
}
function linksAt(pid) { return S.model.links.filter((l) => l.points.includes(pid)); }

function toolDown(px, py, e) {
  const t = S.tool, st = S.toolState, alt = e.altKey;
  if (t === 'gearplace') { const s = snapAt(px, py, alt); if (s) createGears([s.x, s.y]); return; }
  if (t === 'select' || t === 'drag') {
    const pk = pickAt(px, py);
    if (t === 'select') select(pk ? { type: pk.type, id: pk.id } : null);
    if (pk && pk.type === 'point') {
      const p = pById(pk.id);
      if (S.ws === 'design' && t === 'select') S.drag = { kind: 'design', id: pk.id, x0: px, y0: py, moved: false };
      else if (S.ws !== 'design' && !p.fixed) S.drag = { kind: 'mech', id: pk.id, x0: px, y0: py, moved: false };
    }
    return;
  }
  if (t === 'link') {
    const s = snapAt(px, py, alt);
    if (!s) return;
    if (!st.a) { st.a = s; return; }
    if (s.pid && s.pid === st.a.pid) return;
    if (!s.pid && !st.a.pid && Math.hypot(s.x - st.a.x, s.y - st.a.y) < 1e-6) return;
    let endId;
    commit((m) => { const a = ensurePoint(m, st.a); endId = ensurePoint(m, s); addLink(m, [a, endId]); });
    st.a = { pid: endId, x: pById(endId).x, y: pById(endId).y };
    return;
  }
  if (t === 'plate') {
    const s = snapAt(px, py, alt);
    if (!s) return;
    st.pts = st.pts || [];
    if (st.pts.length >= 3 && ((s.pid && s.pid === st.pts[0].pid) || Math.hypot(s.x - st.pts[0].x, s.y - st.pts[0].y) < 1e-9)) return finishPlate();
    if (s.pid && st.pts.some((q) => q.pid === s.pid)) return;
    st.pts.push(s);
    return;
  }
  if (t === 'ground') {
    const pk = pickAt(px, py, ['point']);
    if (pk) { commit((m) => { const p = m.points.find((q) => q.id === pk.id); p.fixed = !p.fixed; }); toast(pById(pk.id).fixed ? 'Point fixed to ground' : 'Point freed'); return; }
    const s = snapAt(px, py, alt);
    if (s) commit((m) => { newPoint(m, s.x, s.y, true); });
    return;
  }
  if (t === 'cpoint') {
    if (!st.link) { const pk = pickAt(px, py, ['link']); if (pk) { st.link = pk.id; select({ type: 'link', id: pk.id }); $('#hint').innerHTML = `<b>Point on ${esc(lName(pk.id))}</b>: click where the new point goes. Esc when done.`; } return; }
    const s = snapAt(px, py, alt);
    if (!s || s.pid) { if (s && s.pid) toast('Click an empty spot: the point must be new'); return; }
    const P = S.sys.P0, l = lById(st.link);
    // place in design coordinates: convert from the shown pose into the link's design frame
    const d = toDesign(st.link, s.x, s.y);
    commit((m) => { const id = newPoint(m, d[0], d[1]); m.links.find((q) => q.id === l.id).points.push(id); });
    return;
  }
  if (t === 'slider') {
    if (!st.p) { const pk = pickAt(px, py, ['point']); if (pk) { st.p = pk.id; $('#hint').innerHTML = `<b>Slider</b> on ${esc(pName(pk.id))}: click the first point of the guide line.`; } else toast('Click an existing point first'); return; }
    const s = snapAt(px, py, alt, st.p);
    if (!s) return;
    if (!st.a) { st.a = s; $('#hint').innerHTML = '<b>Slider</b>: click the second point of the guide line.'; return; }
    if (s.pid && s.pid === st.a.pid) return;
    commit((m) => {
      const a = ensurePoint(m, st.a, true), b = ensurePoint(m, s, true);
      // move the sliding point onto the guide in the design pose
      const P = m.points.find((q) => q.id === st.p), A = m.points.find((q) => q.id === a), B = m.points.find((q) => q.id === b);
      const ux = B.x - A.x, uy = B.y - A.y, L2 = ux * ux + uy * uy;
      if (L2 > 0 && !P.fixed) { const tt = ((P.x - A.x) * ux + (P.y - A.y) * uy) / L2; P.x = A.x + tt * ux; P.y = A.y + tt * uy; }
      m.sliders.push({ id: nid('s'), name: nextName('Slider', m.sliders), point: st.p, a, b });
    });
    setTool('slider');
    return;
  }
  if (t === 'motor') {
    const pk = pickAt(px, py, ['link']);
    if (!pk) { toast('Click a link'); return; }
    const l = lById(pk.id), w = view.screenToWorld(px, py), P = currentPose();
    const cand = l.points.map((id) => ({ id, p: pById(id), k: S.sys.idx.get(id) }));
    const dist = (c) => Math.hypot(P[2 * c.k] - w[0], P[2 * c.k + 1] - w[1]);
    let a = cand.filter((c) => c.p.fixed).sort((x, y) => dist(x) - dist(y))[0] || cand.sort((x, y) => dist(x) - dist(y))[0];
    const b = cand.find((c) => c.id !== a.id && c.id === l.points[1]) || cand.find((c) => c.id !== a.id);
    commit((m) => { m.motors.push({ id: nid('m'), name: nextName('Motor', m.motors), kind: 'rotary', a: a.id, b: b.id, link: l.id, law: { type: 'speed', rate: Math.PI }, mode: 'motion', torque: { type: 'dc', stall: 1, noLoad: 30 } }); });
    select({ type: 'motor', id: S.model.motors[S.model.motors.length - 1].id });
    if (!a.p.fixed) toast('Note: the motor’s pivot is not grounded, so it turns the link relative to the ground frame.');
    setTool('select');
    return;
  }
  if (t === 'measure') {
    if (st.b) { // third click places the dimension where the mouse is
      const w = view.screenToWorld(px, py);
      if (!w) return;
      const type = st.type || 'aligned';
      const d = { p1: st.a, p2: st.b, type, off: dimOffsetFor(st.a, st.b, type, w) };
      commit((m) => m.dims.push({ id: nid('d'), name: nextName('D', m.dims).replace(' ', ''), p1: d.p1, p2: d.p2, type: d.type, off: d.off }));
      select({ type: 'dim', id: S.model.dims[S.model.dims.length - 1].id });
      S.toolState = {};
      setTool('measure');
      return;
    }
    const pk = pickAt(px, py, ['point']);
    if (!pk) { toast('Click a point'); return; }
    if (!st.a) { st.a = pk.id; return; }
    if (pk.id === st.a) return;
    st.b = pk.id; st.type = st.type || 'aligned';
    $('#hint').innerHTML = '<b>Dimension</b>: move the mouse to set the offset, click to place. H horizontal · V vertical · A aligned.';
    return;
  }
  if (t === 'linear' || t === 'spring' || t === 'merge') {
    const pk = pickAt(px, py, ['point']);
    if (!pk) { toast('Click a point'); return; }
    if (!st.a) { st.a = pk.id; return; }
    if (pk.id === st.a) return;
    const a = st.a, b = pk.id;
    S.toolState = {};
    if (t === 'linear') {
      if (S.model.links.some((l) => l.points.includes(a) && l.points.includes(b))) { toast('Both points are on the same rigid link: pick points on different bodies'); return; }
      commit((m) => m.motors.push({ id: nid('m'), name: nextName('Cylinder', m.motors.filter((q) => q.kind === 'linear')), kind: 'linear', a, b, law: { type: 'oscillate', amp: charSize() * 0.08, freq: 0.5 }, mode: 'motion', torque: { F: 0 } }));
      select({ type: 'motor', id: S.model.motors[S.model.motors.length - 1].id });
      setTool('select');
    }
    if (t === 'spring') { commit((m) => m.springs.push({ id: nid('k'), name: nextName('Spring', m.springs), p1: a, p2: b, k: 1000, c: 0, L0: null })); select({ type: 'spring', id: S.model.springs[S.model.springs.length - 1].id }); }
    if (t === 'merge') {
      commit((m) => {
        const rep = (id) => (id === b ? a : id);
        for (const l of m.links) l.points = [...new Set(l.points.map(rep))];
        m.links = m.links.filter((l) => l.points.length >= 2);
        for (const s of m.sliders) { s.point = rep(s.point); s.a = rep(s.a); s.b = rep(s.b); }
        for (const mo of m.motors) { mo.a = rep(mo.a); mo.b = rep(mo.b); }
        for (const s of m.springs) { s.p1 = rep(s.p1); s.p2 = rep(s.p2); }
        for (const f of m.forces) f.point = rep(f.point);
        for (const g of m.gears || []) { g.axisA = rep(g.axisA); g.axisB = rep(g.axisB); }
        for (const d of m.dims || []) { d.p1 = rep(d.p1); d.p2 = rep(d.p2); }
        m.dims = (m.dims || []).filter((d) => d.p1 !== d.p2);
        m.points = m.points.filter((p) => p.id !== b);
      });
      toast('Points joined');
    }
    return;
  }
  if (t === 'gear') {
    const pk = pickAt(px, py, ['link']);
    if (!pk) { toast('Click a link'); return; }
    if (!st.a) { st.a = pk.id; select({ type: 'link', id: pk.id }); $('#hint').innerHTML = '<b>Gear pair</b>: now click the second gear’s link.'; return; }
    if (pk.id === st.a) return;
    const axis = (lid) => { const l = lById(lid); return (l.points.find((id) => pById(id).fixed) || l.points[0]); };
    const la = st.a, lb = pk.id;
    commit((m) => m.gears.push({ id: nid('g'), name: nextName('Gear pair', m.gears), kind: 'external', linkA: la, linkB: lb, NA: 20, NB: 20, carrier: null, axisA: axis(la), axisB: axis(lb) }));
    select({ type: 'gear', id: S.model.gears[S.model.gears.length - 1].id });
    setTool('select');
    return;
  }
  if (t === 'force' || t === 'pmass') {
    const pk = pickAt(px, py, ['point']);
    if (!pk) { toast('Click a point'); return; }
    if (t === 'force') { commit((m) => m.forces.push({ id: nid('f'), name: nextName('Force', m.forces), point: pk.id, fx: 0, fy: -10 })); select({ type: 'force', id: S.model.forces[S.model.forces.length - 1].id }); }
    else { commit((m) => { const p = m.points.find((q) => q.id === pk.id); p.mass = p.mass || 0.1; }); select({ type: 'point', id: pk.id }); }
    return;
  }
  if (t === 'torque') {
    const pk = pickAt(px, py, ['link']);
    if (!pk) { toast('Click a link'); return; }
    commit((m) => m.torques.push({ id: nid('t'), name: nextName('Torque', m.torques), link: pk.id, T: 1 }));
    select({ type: 'torque', id: S.model.torques[S.model.torques.length - 1].id });
    return;
  }
  if (t === 'delete') {
    const pk = pickAt(px, py);
    if (pk) deleteEntity({ type: pk.type, id: pk.id });
  }
}
// Shown pose → design frame of a link (so points added while animating land in the right place).
function toDesign(lid, x, y) {
  if (S.ws === 'design') return [x, y];
  const l = S.sys.links.find((q) => q.id === lid), P = currentPose(), D = S.sys.P0;
  const a = [P[2 * l.i], P[2 * l.i + 1]], b = [P[2 * l.j], P[2 * l.j + 1]], a0 = [D[2 * l.i], D[2 * l.i + 1]], b0 = [D[2 * l.j], D[2 * l.j + 1]];
  const th = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(b0[1] - a0[1], b0[0] - a0[0]);
  const c = Math.cos(-th), s = Math.sin(-th), rx = x - a[0], ry = y - a[1];
  return [a0[0] + c * rx - s * ry, a0[1] + s * rx + c * ry];
}
function finishPlate() {
  const pts = S.toolState.pts || [];
  if (pts.length < 3) { toast('A plate needs at least three points'); return; }
  commit((m) => { const ids = pts.map((s) => ensurePoint(m, s)); const id = addLink(m, ids); m.links.find((l) => l.id === id).name = nextName('Plate', m.links.filter((l) => l.points.length > 2)); });
  S.toolState = {};
  view.setGhost(null);
}
function toolMove(px, py, e) {
  const t = S.tool, st = S.toolState;
  if (t === 'gearplace') { const s = snapAt(px, py, e.altKey); if (s) view.setGhost(gearGhost([s.x, s.y])); return; }
  const s = ['link', 'plate', 'slider', 'cpoint', 'ground'].includes(t) ? snapAt(px, py, e.altKey) : null;
  if (t === 'link' && s) {
    const g = { rings: [{ x: s.x, y: s.y, r: s.pid ? 9 : 5 }] };
    if (st.a) { g.lines = [[[st.a.x, st.a.y], [s.x, s.y]]]; g.dots = [{ x: st.a.x, y: st.a.y }]; const L = Math.hypot(s.x - st.a.x, s.y - st.a.y); setStatusXY(`L ${fmt(L * MM, 5)} mm · ${fmt(Math.atan2(s.y - st.a.y, s.x - st.a.x) / deg, 4)}°`); }
    view.setGhost(g);
  } else if (t === 'plate' && s) {
    const pts = (st.pts || []).map((q) => [q.x, q.y]);
    const lines = [];
    for (let i = 1; i < pts.length; i++) lines.push([pts[i - 1], pts[i]]);
    if (pts.length) { lines.push([pts[pts.length - 1], [s.x, s.y]]); if (pts.length >= 2) lines.push([[s.x, s.y], pts[0]]); }
    view.setGhost({ lines, rings: [{ x: s.x, y: s.y, r: s.pid ? 9 : 5 }], dots: pts.map(([x, y]) => ({ x, y })) });
  } else if ((t === 'slider' || t === 'cpoint' || t === 'ground') && s) {
    const g = { rings: [{ x: s.x, y: s.y, r: s.pid ? 9 : 5 }] };
    if (t === 'slider' && st.a) g.lines = [[[st.a.x, st.a.y], [s.x, s.y]]];
    view.setGhost(g);
  } else if (t === 'measure' && st.b) {
    const w = view.screenToWorld(px, py);
    if (w) { st.preview = { p1: st.a, p2: st.b, type: st.type || 'aligned', off: dimOffsetFor(st.a, st.b, st.type || 'aligned', w) }; renderDims(); }
  } else if (['linear', 'spring', 'merge', 'measure'].includes(t) && st.a) {
    const P = currentPose(), k = S.sys.idx.get(st.a), w = view.screenToWorld(px, py);
    if (w) view.setGhost({ lines: [[[P[2 * k], P[2 * k + 1]], w]], dots: [{ x: P[2 * k], y: P[2 * k + 1] }] });
  } else if (!st.keepGhost && t !== 'select' && t !== 'drag') view.setGhost(null);
}

// pointer plumbing
const canvas = view.canvas;
let rightDown = null, rafMove = 0, lastMoveEv = null;
canvas.addEventListener('pointerdown', (e) => {
  closePops();
  if (e.button === 2) { rightDown = { x: e.clientX, y: e.clientY }; return; }
  if (e.button !== 0 || S.nav) return;
  canvas.setPointerCapture(e.pointerId);
  const r = canvas.getBoundingClientRect();
  toolDown(e.clientX - r.left, e.clientY - r.top, e);
});
canvas.addEventListener('pointermove', (e) => {
  lastMoveEv = e;
  if (rafMove) return;
  rafMove = requestAnimationFrame(() => { rafMove = 0; onMove(lastMoveEv); });
});
function onMove(e) {
  const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
  const w = view.screenToWorld(px, py);
  if (w) setStatusXY(`x ${fmt(w[0] * MM, 5)}  y ${fmt(w[1] * MM, 5)} mm`);
  if (S.drag) {
    const d = S.drag;
    if (!d.moved && Math.hypot(px - d.x0, py - d.y0) < 3) return;
    if (d.kind === 'design') {
      if (!d.moved) { pushUndo(); d.moved = true; }
      const s = snapAt(px, py, e.altKey, d.id);
      if (!s) return;
      const p = pById(d.id);
      p.x = s.pid ? s.dx : s.x; p.y = s.pid ? s.dy : s.y;
      modelChanged({ light: true });
      renderInspectorValues();
    } else if (d.kind === 'mech') {
      if (!d.moved) { d.moved = true; stopPlay(); d.P = Float64Array.from(currentPose()); d.sys = E.compile(prepared(), { forward: true }); }
      const k = d.sys.idx.get(d.id);
      if (w) { E.dragTo(d.sys, d.P, k, w[0], w[1]); view.setPose(d.P); d.lastP = d.P; }
    }
    return;
  }
  if (S.nav) return;
  if (S.tool === 'select' || S.tool === 'delete' || S.tool === 'drag') {
    const pk = pickAt(px, py, S.tool === 'drag' ? ['point'] : null);
    const h = pk ? { type: pk.type, id: pk.id } : null;
    if (JSON.stringify(h) !== JSON.stringify(S.hover)) { S.hover = h; view.setHighlight(S.sel, S.hover); canvas.style.cursor = h ? (S.tool === 'delete' ? 'not-allowed' : h.type === 'point' ? 'move' : 'pointer') : (S.tool === 'select' ? 'default' : 'crosshair'); }
  } else toolMove(px, py, e);
}
canvas.addEventListener('pointerup', (e) => {
  const d = S.drag;
  S.drag = null;
  if (!d || !d.moved) return;
  if (d.kind === 'design') modelChanged();
  if (d.kind === 'mech' && d.lastP) {
    S.startPose = Float64Array.from(d.lastP);
    const keep = S.startPose;
    S.frame = 0;
    runSim();
    S.startPose = keep;
    toast(S.model.motors.length ? 'Motion restarts from the dragged pose' : 'Pose set');
  }
});
canvas.addEventListener('dblclick', () => { if (S.tool === 'plate') finishPlate(); });
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (rightDown && Math.hypot(e.clientX - rightDown.x, e.clientY - rightDown.y) < 5) {
    if (S.tool !== 'select' && (S.toolState.a || S.toolState.pts || S.toolState.p || S.toolState.link)) { S.toolState = {}; view.setGhost(null); setTool(S.tool); }
    else markingMenu(e.clientX, e.clientY);
  }
  rightDown = null;
});
canvas.addEventListener('pointerleave', () => { if (S.hover) { S.hover = null; view.setHighlight(S.sel, null); } });

function markingMenu(cx, cy) {
  const mm = $('#mm');
  const r = vpEl.getBoundingClientRect();
  const x = cx - r.left, y = cy - r.top;
  const items = [
    ['Select', () => setTool('select')], ['Link', () => setTool('link')], ['Ground pivot', () => setTool('ground')], ['Motor', () => setTool('motor')],
    ['Repeat ' + (TOOLS[S.lastTool] ? S.lastTool : 'link'), () => setTool(S.lastTool)], ['Delete', () => (S.sel ? deleteEntity(S.sel) : setTool('delete'))], ['Fit view', fitView], ['Undo', undo],
  ];
  const R = 86;
  mm.innerHTML = `<div class="mmc" style="left:${x}px;top:${y}px"></div>` + items.map(([t], i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / items.length; return `<button class="mmi" data-i="${i}" style="left:${(x + R * Math.cos(a)).toFixed(0)}px;top:${(y + R * Math.sin(a) * 0.82).toFixed(0)}px">${esc(t)}</button>`; }).join('');
  mm.querySelectorAll('.mmi').forEach((b) => b.addEventListener('click', () => { mm.innerHTML = ''; items[+b.dataset.i][1](); }));
  setTimeout(() => document.addEventListener('pointerdown', function off(ev) { if (!ev.target.closest('.mmi')) { mm.innerHTML = ''; } document.removeEventListener('pointerdown', off, true); }, true), 0);
}

// ---------------------------------------------------------------- delete
function deleteEntity(ref) {
  const label = ref.type;
  commit((m) => {
    const used = (id) => m.links.some((l) => l.points.includes(id)) || m.sliders.some((s) => [s.point, s.a, s.b].includes(id)) || m.motors.some((q) => q.a === id || q.b === id) || m.springs.some((s) => s.p1 === id || s.p2 === id) || m.forces.some((f) => f.point === id);
    const dropRefsToPoint = (id) => {
      m.sliders = m.sliders.filter((s) => ![s.point, s.a, s.b].includes(id));
      m.motors = m.motors.filter((q) => q.a !== id && q.b !== id);
      m.springs = m.springs.filter((s) => s.p1 !== id && s.p2 !== id);
      m.forces = m.forces.filter((f) => f.point !== id);
    };
    const dropLink = (lid) => {
      m.links = m.links.filter((l) => l.id !== lid);
      m.gears = m.gears.filter((g) => g.linkA !== lid && g.linkB !== lid && g.carrier !== lid);
      m.motors = m.motors.filter((q) => q.link !== lid || q.kind === 'linear');
      m.torques = m.torques.filter((t) => t.link !== lid);
    };
    if (ref.type === 'point') {
      for (const l of [...m.links]) if (l.points.includes(ref.id)) { l.points = l.points.filter((q) => q !== ref.id); if (l.points.length < 2) dropLink(l.id); }
      dropRefsToPoint(ref.id);
      m.points = m.points.filter((p) => p.id !== ref.id);
    } else if (ref.type === 'link') {
      const pts = lById(ref.id).points;
      dropLink(ref.id);
      for (const id of pts) if (!used(id) && !m.points.find((p) => p.id === id)?.fixed) { dropRefsToPoint(id); m.points = m.points.filter((p) => p.id !== id); }
    } else {
      const arr = { slider: 'sliders', motor: 'motors', gear: 'gears', spring: 'springs', force: 'forces', torque: 'torques', dim: 'dims' }[ref.type];
      if (arr) m[arr] = m[arr].filter((o) => o.id !== ref.id);
    }
    const alive = new Set(m.points.map((p) => p.id));
    m.dims = (m.dims || []).filter((d) => alive.has(d.p1) && alive.has(d.p2));
    m.view.traces = (m.view.traces || []).filter((id) => alive.has(id));
    m.view.vectors = (m.view.vectors || []).filter((id) => alive.has(id));
  });
  if (S.sel && S.sel.id === ref.id) S.sel = null;
  validateSel();
  renderInspector(); renderTree();
  toast(`Deleted ${label}`);
}

// ---------------------------------------------------------------- selection
function select(ref) {
  S.sel = ref && findEntity(ref) ? ref : null;
  S.panel = null;
  view.setHighlight(S.sel, S.hover);
  renderTree(); renderInspector();
  if (S.ws !== 'design') showPose();
  $('#stSel').textContent = S.sel ? `${S.sel.type}: ${findEntity(S.sel).name || S.sel.id}` : '';
  if (S.sel && innerWidth <= 980) $('#ins').classList.add('show');
}

// ---------------------------------------------------------------- ribbon
const WS = {
  design: { name: 'DESIGN', sub: 'Build the mechanism', groups: [
    ['CREATE', [['tool', 'link', 'Link', I.link, 'L'], ['tool', 'plate', 'Plate', I.plate, 'T'], ['tool', 'ground', 'Ground pivot', I.ground, 'G'], ['tool', 'slider', 'Slider', I.slider, 'S'], ['tool', 'cpoint', 'Point on link', I.cpoint, 'P']]],
    ['MODIFY', [['tool', 'select', 'Select', I.select, 'V'], ['tool', 'merge', 'Join points', I.merge, 'J'], ['tool', 'delete', 'Delete', I.del, '']]],
    ['ACTUATE', [['tool', 'motor', 'Motor', I.motor, 'M'], ['tool', 'linear', 'Cylinder', I.linear, 'C'], ['cmd', 'gearwiz', 'Spur gear', I.gear, 'E']]],
    ['LOADS', [['tool', 'spring', 'Spring', I.spring, 'K'], ['tool', 'force', 'Force', I.force, ''], ['tool', 'torque', 'Torque', I.torque, ''], ['tool', 'pmass', 'Point mass', I.pmass, '']]],
    ['INSERT', [['cmd', 'library', 'Learn library', I.library, ''], ['cmd', 'import', 'Import', I.import, '']]],
    ['INSPECT', [['tool', 'measure', 'Measure', I.measure, 'D'], ['cmd', 'dof', 'DOF check', I.dof, '']]],
  ] },
  motion: { name: 'MOTION', sub: 'Kinematic analysis', groups: [
    ['SIMULATE', [['cmd', 'run', 'Run', I.run, 'R'], ['cmd', 'simset', 'Settings', I.settings, '']]],
    ['DRIVE', [['tool', 'motor', 'Motor', I.motor, 'M'], ['tool', 'linear', 'Cylinder', I.linear, 'C'], ['tool', 'drag', 'Drag', I.drag, '']]],
    ['DISPLAY', [['tog', 'trace', 'Paths', I.trace, ''], ['tog', 'vel', 'Velocity', I.vel, ''], ['tog', 'acc', 'Accel.', I.acc, ''], ['tog', 'ic', 'Instant centres', I.ic, '']]],
    ['RESULTS', [['cmd', 'plot', 'Plot', I.plot, ''], ['cmd', 'csvall', 'Export CSV', I.csv, ''], ['cmd', 'video', 'Export video', I.video, '']]],
  ] },
  dynamics: { name: 'DYNAMICS', sub: 'Forces and torques', groups: [
    ['SETUP', [['cmd', 'mass', 'Mass', I.mass, ''], ['tog', 'gravity', 'Gravity', I.gravity, ''], ['tool', 'spring', 'Spring', I.spring, 'K'], ['tool', 'force', 'Force', I.force, ''], ['tool', 'torque', 'Torque', I.torque, ''], ['tool', 'pmass', 'Point mass', I.pmass, '']]],
    ['SOLVE', [['cmd', 'inverse', 'Inverse dynamics', I.inverse, ''], ['cmd', 'forward', 'Simulate forces', I.forward, '']]],
    ['DISPLAY', [['tog', 'jforce', 'Joint forces', I.jforce, ''], ['tog', 'trace', 'Paths', I.trace, ''], ['tog', 'vel', 'Velocity', I.vel, '']]],
    ['RESULTS', [['cmd', 'plot', 'Plot', I.plot, ''], ['cmd', 'energy', 'Energy check', I.energy, '']]],
  ] },
  analysis: { name: 'ANALYSIS', sub: 'Engineering tools', groups: [
    ['DRIVE', [['app', 'motor', 'Motor sizing', I.mSize, ''], ['app', 'flywheel', 'Flywheel', I.fly, '']]],
    ['STRENGTH', [['app', 'strength', 'Link stress', I.beam, '']]],
    ['LINKAGE', [['app', 'linkage', 'Linkage check', I.fourbar, '']]],
    ['SYNTHESIS', [['app', 'fgen', 'Function generator', I.fgen, ''], ['app', 'crank', 'Crank-rocker', I.crank, '']]],
    ['REPORT', [['cmd', 'reportview', 'Engineering report', I.report, ''], ['app', 'report', 'Text summary', I.csv, '']]],
  ] },
};
function renderRibbon() {
  const w = WS[S.ws];
  const rib = $('#rib');
  rib.innerHTML = `<button class="wsbtn" id="wsBtn" aria-haspopup="menu" title="Switch workspace"><small>Workspace</small><b>${w.name} ${I.ws}</b></button>` + w.groups.map(([title, items]) => `<div class="grp"><div class="btns">${items.map(([kind, id, label, icon, key]) => `<button class="rb${kind === 'cmd' && id === 'run' ? ' prim' : ''}" data-kind="${kind}" data-id="${id}" title="${esc(label)}${key ? ' (' + key + ')' : ''}">${icon}<span>${esc(label)}</span></button>`).join('')}</div><div class="gt">${title}</div></div>`).join('');
  rib.querySelectorAll('.rb').forEach((b) => b.addEventListener('click', () => ribbonAction(b.dataset.kind, b.dataset.id)));
  $('#wsBtn').addEventListener('click', (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    popMenu(r.left, r.bottom + 4, Object.entries(WS).map(([k, v]) => [`${v.name} · ${v.sub}`, () => setWorkspace(k), k === S.ws ? '✓' : '']));
  });
  syncRibbon();
}
function syncRibbon() {
  document.querySelectorAll('.rb').forEach((b) => {
    const k = b.dataset.kind, id = b.dataset.id;
    if (k === 'tool') b.classList.toggle('on', S.tool === id);
    if (k === 'tog') b.classList.toggle('on', id === 'gravity' ? !!S.model.gravity.on : !!S.display[id]);
    if (k === 'app') b.classList.toggle('on', S.panel === 'app:' + id);
    if (k === 'cmd' && id === 'forward') b.classList.toggle('on', S.simMode === 'fwd');
    if (k === 'cmd' && id === 'inverse') b.classList.toggle('on', S.simMode === 'kin' && S.ws === 'dynamics');
  });
}
function ribbonAction(kind, id) {
  if (kind === 'tool') { setTool(S.tool === id && id !== 'select' ? 'select' : id); return; }
  if (kind === 'tog') {
    if (id === 'gravity') { commit((m) => { m.gravity.on = !m.gravity.on; }); toast(`Gravity ${S.model.gravity.on ? 'on' : 'off'}`); }
    else { S.display[id] = !S.display[id]; showPose(); }
    syncRibbon();
    return;
  }
  if (kind === 'app') { openPanel('app:' + id); return; }
  switch (id) {
    case 'library': openLibrary(); break;
    case 'gearwiz': openGearWizard(); break;
    case 'video': openVideoExport(); break;
    case 'reportview': openReport(); break;
    case 'import': importFile(); break;
    case 'dof': openPanel('app:linkage'); break;
    case 'run': S.frame = 0; runSim('kin'); play(true); break;
    case 'simset': S.sel = null; S.panel = null; renderInspector(); $('#ins').classList.add('show'); break;
    case 'plot': openResults(!$('#res').classList.contains('open')); break;
    case 'csvall': exportCsv(true); break;
    case 'mass': openPanel('mass'); break;
    case 'inverse': S.simMode = 'kin'; S.startPose = null; runSim('kin'); S.plotKeys = null; ensurePlotKeys(); openResults(true); syncRibbon(); break;
    case 'forward': S.frame = 0; runSim('fwd'); S.plotKeys = null; ensurePlotKeys(); openResults(true); play(true); syncRibbon(); toast(S.sim.status.ok ? `Forward dynamics: ${S.sim.frames.length} steps in ${fmt(S.sim.ms / 1000, 2)} s` : S.sim.status.message); break;
    case 'energy': openPanel('energy'); break;
  }
}
function setWorkspace(ws) {
  if (!WS[ws]) ws = 'design';
  S.ws = ws;
  if (ws === 'motion') S.simMode = 'kin';
  setTool('select');
  renderRibbon();
  if (ws === 'design') { stopPlay(); openResults(false); showPose(); }
  else {
    ensureSim();
    S.plotKeys = null; ensurePlotKeys();
    openResults(true);
  }
  if (ws !== 'design') requestAnimationFrame(() => requestAnimationFrame(ensureVisible));
  if (S.panel && S.panel.startsWith('app:') && ws !== 'analysis') S.panel = null;
  if (ws === 'analysis' && !S.panel) S.panel = 'app:motor';
  renderInspector();
  renderStatus();
  showPose();
  LS.set('machinerylab2.autosave', JSON.stringify({ model: S.model, ws: S.ws }));
}

// ---------------------------------------------------------------- browser tree
const collapsed = new Set();
function renderTree() {
  const m = S.model, sel = S.sel;
  const sm = (svg) => svg.replace('<svg ', '<svg class="ic" ');
  const isSel = (ref) => sel && sel.type === ref.type && sel.id === ref.id;
  const item = (ref, icon, name, tag = '', off = false) => `<li><button class="bi${isSel(ref) ? ' sel' : ''}${off ? ' off' : ''}" data-type="${ref.type}" data-id="${esc(ref.id)}">${icon}<span class="nm">${esc(name)}</span>${tag ? `<span class="tag">${esc(tag)}</span>` : ''}</button></li>`;
  const section = (key, label, rows) => rows.length ? `<div class="bsec${collapsed.has(key) ? ' closed' : ''}"><button data-folder="${key}"><svg viewBox="0 0 10 10"><path d="M1 3l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>${label}<span class="ct">${rows.length}</span></button><ul>${rows.join('')}</ul></div>` : '';
  const parts = m.links.map((l) => item({ type: 'link', id: l.id }, `<span class="sw" style="background:${esc(themeColorOf(l))}"></span>`, l.name, '', l.hidden));
  const gears = (m.gears || []).map((g) => item({ type: 'gear', id: g.id }, sm(I.gear), g.name, `${g.NA}:${g.NB}`));
  const joints = [...m.points.filter((p) => p.fixed).map((p) => item({ type: 'point', id: p.id }, sm(I.ground), p.name, 'pivot')), ...m.sliders.map((q) => item({ type: 'slider', id: q.id }, sm(I.slider), q.name))];
  const drives = m.motors.map((mo) => item({ type: 'motor', id: mo.id }, sm(mo.kind === 'linear' ? I.linear : I.motor), mo.name));
  const loads = [...m.springs.map((q) => item({ type: 'spring', id: q.id }, sm(I.spring), q.name)), ...m.forces.map((f) => item({ type: 'force', id: f.id }, sm(I.force), f.name)), ...m.torques.map((t) => item({ type: 'torque', id: t.id }, sm(I.torque), t.name)), ...m.points.filter((p) => p.mass).map((p) => item({ type: 'point', id: p.id }, sm(I.pmass), p.name, 'mass'))];
  const dims = (m.dims || []).map((d) => item({ type: 'dim', id: d.id }, sm(I.measure), d.name, `${(dimValue(d, currentPose()) * MM).toFixed(1)}`));
  const dof = S.dof ? S.dof.mechDOF : 0, drv = m.motors.length;
  const state = !m.links.length ? '<span>empty</span>' : dof === 0 || (drv && dof - drv <= 0) ? '<span class="ok">ready</span>' : `<span>${dof} DOF</span>`;
  let h = `<button class="bdoc" data-doc="1"><b>${esc(m.name || 'Untitled')}</b>${state}</button>`;
  h += section('parts', 'Parts', parts) + section('gears', 'Gears', gears) + section('joints', 'Supports', joints) + section('drives', 'Drives', drives) + section('loads', 'Loads', loads) + section('dims', 'Dimensions', dims);
  if (!m.links.length) h += `<p class="note" style="padding:6px 14px">Nothing here yet. Draw a link with <b>L</b>, or open the Library.</p>`;
  $('#tree').innerHTML = h;
  $('#tree').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.folder) { collapsed.has(b.dataset.folder) ? collapsed.delete(b.dataset.folder) : collapsed.add(b.dataset.folder); renderTree(); return; }
    if (b.dataset.doc) { select(null); return; }
    if (b.dataset.type) select({ type: b.dataset.type, id: b.dataset.id });
  }));
}
function themeColorOf(l) { return themeColor(l.color, view.theme, S.model.links.indexOf(l)); }

// ---------------------------------------------------------------- inspector
const insBody = $('#insBody');
let insInputs = [];
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v); }
  for (const k of kids) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
let fid = 0;
function field(label, input) { const id = 'f' + ++fid; input.id = input.id || id; return el('div', { class: 'fld' }, el('label', { for: input.id }, label), input); }
function numF(label, get, set, unit = '', o = {}) {
  const inp = el('input', { type: 'number', step: o.step || 'any', value: r4(get()) });
  if (o.min !== undefined) inp.min = o.min;
  inp.addEventListener('change', () => { const v = parseFloat(inp.value); if (!isFinite(v)) { inp.value = r4(get()); return; } if (o.min !== undefined && v < o.min) { inp.value = r4(get()); toast(`Must be at least ${o.min}`); return; } commit(() => set(v)); });
  insInputs.push({ inp, get });
  const wrap = el('div', { class: 'u' }, inp, el('span', {}, unit));
  return field(label, wrap);
}
function textF(label, get, set) { const inp = el('input', { type: 'text', value: get(), spellcheck: 'false' }); inp.addEventListener('change', () => commit(() => set(inp.value.trim() || get()))); return field(label, inp); }
function selF(label, val, opts, set) { const s = el('select'); for (const [v, t] of opts) s.append(el('option', { value: v, selected: v === val }, t)); s.addEventListener('change', () => commit(() => set(s.value))); return field(label, s); }
function chkF(label, val, set) { const c = el('input', { type: 'checkbox' }); c.checked = !!val; c.addEventListener('change', () => commit(() => set(c.checked))); return field(label, c); }
function roF(label, text) { return el('div', { class: 'fld' }, el('label', {}, label), el('div', { class: 'ro' }, text)); }
function sec(t) { return el('div', { class: 'sec' }, t); }
function note(t) { return el('p', { class: 'note' }, t); }
function btn(t, onclick, cls = '') { return el('button', { class: 'btn ' + cls, onclick }, t); }
function title(kind, name) { return el('div', { class: 'ins-title' }, el('div', {}, el('div', { class: 'k' }, kind), el('h3', {}, name))); }
function renderInspectorValues() { for (const { inp, get } of insInputs) if (document.activeElement !== inp) inp.value = r4(get()); }

function openPanel(p) { S.panel = p; if ($('#app').classList.contains('ins-c')) setPanels($('#app').classList.contains('brw-c'), false); renderInspector(); syncRibbon(); if (innerWidth <= 980) $('#ins').classList.add('show'); }
function renderInspector() {
  $('#app').classList.toggle('wide', !!(S.panel && S.panel.startsWith('app:')));
  insInputs = [];
  insBody.innerHTML = '';
  const head = $('#insHead');
  if (S.panel) {
    const close = btn('Close', () => { S.panel = null; renderInspector(); syncRibbon(); });
    if (S.panel.startsWith('app:')) {
      const app = APPS[S.panel.slice(4)];
      head.textContent = 'Analysis';
      insBody.append(title('Application', app.title));
      const box = el('div');
      insBody.append(box);
      ensureSim();
      try { app.render(box, appCtx()); } catch (err) { box.innerHTML = `<p class="note">This tool could not run on the current model: ${esc(err.message)}</p>`; }
      return;
    }
    if (S.panel === 'mass') return renderMassPanel(close);
    if (S.panel === 'energy') return renderEnergyPanel(close);
  }
  head.textContent = 'Properties';
  const ref = S.sel, o = findEntity(ref);
  if (!o) return renderDocPanel();
  const kind = { point: 'Point', link: 'Link', slider: 'Slider', motor: o.kind === 'linear' ? 'Cylinder' : 'Motor', gear: 'Gear pair', spring: 'Spring', force: 'Force', torque: 'Torque', dim: 'Dimension' }[ref.type];
  insBody.append(title(kind, o.name || o.id));
  insBody.append(textF('Name', () => o.name, (v) => (o.name = v)));
  if (ref.type === 'point') {
    insBody.append(numF('X', () => o.x * MM, (v) => (o.x = v / MM), 'mm'), numF('Y', () => o.y * MM, (v) => (o.y = v / MM), 'mm'));
    insBody.append(chkF('Fixed to ground', o.fixed, (v) => (o.fixed = v)));
    insBody.append(numF('Point mass', () => o.mass || 0, (v) => { if (v > 0) o.mass = v; else delete o.mass; }, 'kg', { min: 0 }));
    const tr = (S.model.view.traces || []).includes(o.id), vc = (S.model.view.vectors || []).includes(o.id);
    insBody.append(chkF('Trace path', tr, (v) => { const a = S.model.view.traces; S.model.view.traces = v ? [...new Set([...a, o.id])] : a.filter((q) => q !== o.id); }));
    insBody.append(chkF('Always show vectors', vc, (v) => { const a = S.model.view.vectors; S.model.view.vectors = v ? [...new Set([...a, o.id])] : a.filter((q) => q !== o.id); }));
    const ls = linksAt(o.id);
    insBody.append(note(ls.length ? `On ${ls.map((l) => l.name).join(', ')}${ls.length + (o.fixed ? 1 : 0) >= 2 ? ' — revolute joint' : ''}.` : 'Not attached to any link yet.'));
    if (S.ws !== 'design' && S.sim.frames.length > 1) {
      const fr = S.sim.frames[S.frame], k = S.sim.sys.idx.get(o.id);
      insBody.append(sec('At current frame'));
      insBody.append(roF('Speed |v|', `${fmt(Math.hypot(fr.V[2 * k], fr.V[2 * k + 1]) * MM)} mm/s`), roF('Accel. |a|', `${fmt(Math.hypot(fr.A[2 * k], fr.A[2 * k + 1]) * MM)} mm/s²`));
      const b = el('div', { class: 'row' }, btn('Plot speed', () => setPlot([`pt:${o.id}:v`])), btn('Plot x, y', () => setPlot([`pt:${o.id}:x`, `pt:${o.id}:y`])), btn('Plot acceleration', () => setPlot([`pt:${o.id}:a`])));
      insBody.append(b);
    }
  }
  if (ref.type === 'link') {
    const c = el('input', { type: 'color', value: o.color || '#888888' });
    c.addEventListener('change', () => commit(() => (o.color = c.value)));
    insBody.append(field('Colour', c), chkF('Ghosted', !!o.hidden, (v) => (o.hidden = v)));
    insBody.append(roF('Points', o.points.map(pName).join(' – ')));
    if (o.points.length === 2) {
      const [a, b] = o.points.map(pById);
      insBody.append(numF('Length', () => Math.hypot(b.x - a.x, b.y - a.y) * MM, (v) => { const L = Math.hypot(b.x - a.x, b.y - a.y) || 1; const mv = b.fixed && !a.fixed ? a : b, fx = mv === b ? a : b; const f = v / MM / L; mv.x = fx.x + (mv.x - fx.x) * f; mv.y = fx.y + (mv.y - fx.y) * f; }, 'mm', { min: 0.001 }));
    } else {
      for (let i = 1; i < o.points.length; i++) { const a = pById(o.points[0]), b = pById(o.points[i]); insBody.append(roF(`${a.name}–${b.name}`, `${fmt(Math.hypot(b.x - a.x, b.y - a.y) * MM, 5)} mm`)); }
    }
    insBody.append(sec('Section and material'));
    insBody.append(selF('Material', o.material, E.MATERIALS.map((m) => [m.id, m.name]), (v) => (o.material = v)));
    insBody.append(numF('Width', () => o.width * MM, (v) => (o.width = v / MM), 'mm', { min: 0.1 }), numF('Thickness', () => o.thick * MM, (v) => (o.thick = v / MM), 'mm', { min: 0.1 }));
    insBody.append(selF('Mass from', o.massMode, [['auto', 'Material and section'], ['manual', 'Entered values']], (v) => { o.massMode = v; if (v === 'manual' && !o.mass) { const pl = prepared().links.find((q) => q.id === o.id); o.mass = { m: pl.mass.m, IG: pl.mass.IG, cg: pl.mass.cg }; } }));
    const mp = prepared().links.find((q) => q.id === o.id).mass || { m: 0, IG: 0, cg: [0, 0] };
    if (o.massMode === 'manual') {
      insBody.append(numF('Mass', () => o.mass.m, (v) => (o.mass.m = v), 'kg', { min: 0 }), numF('Inertia I_G', () => o.mass.IG * 1e6, (v) => (o.mass.IG = v / 1e6), 'kg·mm²', { min: 0 }), numF('CoG x', () => o.mass.cg[0] * MM, (v) => (o.mass.cg[0] = v / MM), 'mm'), numF('CoG y', () => o.mass.cg[1] * MM, (v) => (o.mass.cg[1] = v / MM), 'mm'));
    } else insBody.append(roF('Mass', `${fmt(mp.m * 1000, 4)} g`), roF('Inertia I_G', `${fmt(mp.IG * 1e6, 4)} kg·mm²`), roF('CoG', `${fmt(mp.cg[0] * MM, 4)}, ${fmt(mp.cg[1] * MM, 4)} mm`));
    if (S.ws !== 'design' && S.sim.frames.length > 1) {
      const fr = S.sim.frames[S.frame], l = S.sim.sys.links.find((q) => q.id === o.id), k = E.linkKinematics(l, fr.P, fr.V, fr.A);
      insBody.append(sec('At current frame'), roF('Angle', `${fmt(k.angle / deg, 5)}°`), roF('ω', `${fmt(k.omega)} rad/s`), roF('α', `${fmt(k.alpha)} rad/s²`));
      insBody.append(el('div', { class: 'row' }, btn('Plot ω', () => setPlot([`ln:${o.id}:w`])), btn('Plot angle', () => setPlot([`ln:${o.id}:th`])), btn('Plot joint forces', () => setPlot(o.points.map((pid) => `pin:${o.id}@${pid}`)))));
    }
  }
  if (ref.type === 'slider') {
    const rail = S.model.links.find((l) => l.points.includes(o.a) && l.points.includes(o.b));
    insBody.append(roF('Sliding point', pName(o.point)), roF('Guide', `${pName(o.a)} → ${pName(o.b)}`), roF('Guide on', rail ? rail.name : pById(o.a)?.fixed && pById(o.b)?.fixed ? 'Ground' : 'Moving points'));
    insBody.append(note('The sliding point stays on the line through the two guide points. Pin a link to it for a slider block; put the guide on a link for a slot.'));
  }
  if (ref.type === 'motor') renderMotorProps(o);
  if (ref.type === 'gear') {
    const linkOpts = S.model.links.map((l) => [l.id, l.name]);
    insBody.append(selF('Type', o.kind, [['external', 'External mesh (opposite rotation)'], ['internal', 'Internal mesh / ring'], ['belt', 'Belt or chain (same rotation)']], (v) => (o.kind = v)));
    insBody.append(selF('Gear A on', o.linkA, linkOpts, (v) => (o.linkA = v)), numF('Teeth A', () => o.NA, (v) => (o.NA = Math.max(1, Math.round(v))), 'T', { min: 1, step: 1 }));
    insBody.append(selF('Gear B on', o.linkB || '', [['', 'Ground (fixed ring)'], ...linkOpts], (v) => (o.linkB = v || null)), numF('Teeth B', () => o.NB, (v) => (o.NB = Math.max(1, Math.round(v))), 'T', { min: 1, step: 1 }));
    insBody.append(selF('Carrier (arm)', o.carrier || '', [['', 'None (fixed axes)'], ...linkOpts], (v) => (o.carrier = v || null)));
    const ratio = o.kind === 'external' ? -o.NA / o.NB : o.NA / o.NB;
    insBody.append(roF('Speed ratio ω_B/ω_A', o.carrier ? 'relative to the carrier' : fmt(ratio, 5)));
    insBody.append(note('Gear meshes pass torque between links (pitch circles drawn from the axis distance). Bearing loads from tooth forces are not included.'));
  }
  if (ref.type === 'spring') {
    const a = pById(o.p1), b = pById(o.p2), Ld = Math.hypot(b.x - a.x, b.y - a.y);
    insBody.append(numF('Stiffness k', () => o.k / 1000, (v) => (o.k = v * 1000), 'N/mm', { min: 0 }));
    insBody.append(numF('Free length', () => (o.L0 == null ? Ld : o.L0) * MM, (v) => (o.L0 = v / MM), 'mm', { min: 0 }));
    insBody.append(numF('Damping c', () => o.c || 0, (v) => (o.c = v), 'N·s/m', { min: 0 }));
    insBody.append(roF('Length as drawn', `${fmt(Ld * MM, 5)} mm`), roF('Connects', `${pName(o.p1)} – ${pName(o.p2)}`));
  }
  if (ref.type === 'force') insBody.append(roF('Acts on', pName(o.point)), numF('Fx', () => o.fx, (v) => (o.fx = v), 'N'), numF('Fy', () => o.fy, (v) => (o.fy = v), 'N'), note('Fixed direction in the ground frame. Use a spring or a point mass for loads that move with the mechanism.'));
  if (ref.type === 'dim') {
    insBody.append(roF('Between', `${pName(o.p1)} – ${pName(o.p2)}`));
    insBody.append(roF('Value now', `${(dimValue(o, currentPose()) * MM).toFixed(3)} mm`), roF('As designed', `${(dimValue(o, S.sys.P0) * MM).toFixed(3)} mm`));
    insBody.append(selF('Type', o.type, [['aligned', 'Aligned (true distance)'], ['horizontal', 'Horizontal (Δx)'], ['vertical', 'Vertical (Δy)']], (v) => (o.type = v)));
    insBody.append(numF('Offset from part', () => o.off * MM, (v) => (o.off = v / MM), 'mm'));
    insBody.append(note('Dimensions are annotations: they update live while the mechanism moves. Plot one from Results to see its value over the motion.'));
    if (S.ws !== 'design' && S.sim.frames.length > 1) insBody.append(el('div', { class: 'row' }, btn('Plot this dimension', () => setPlot([`dm:${o.id}`]))));
  }
  if (ref.type === 'torque') insBody.append(roF('Acts on', lName(o.link)), numF('Torque T', () => o.T, (v) => (o.T = v), 'N·m'), note('Positive is counter-clockwise.'));
  insBody.append(el('div', { class: 'row' }, btn('Delete', () => deleteEntity(ref), 'd')));
}
function lawFields(o) {
  const lin = o.kind === 'linear', L = o.law;
  const ang = (v) => (lin ? v * MM : v / deg), unA = lin ? 'mm' : '°', toA = (v) => (lin ? v / MM : v * deg);
  insBody.append(selF('Motion law', L.type, [['speed', lin ? 'Constant speed' : 'Constant speed'], ['oscillate', 'Oscillate (sine)'], ['cycle', 'Rise – dwell – return'], ['poly5', 'Smooth move and hold']], (v) => {
    const per = E.lawPeriod(L) || 1;
    if (v === 'speed') o.law = { type: 'speed', rate: lin ? 0.02 : Math.PI, reverse: L.reverse };
    if (v === 'oscillate') o.law = { type: 'oscillate', amp: lin ? 0.02 : 30 * deg, freq: 1 / per, reverse: L.reverse };
    if (v === 'cycle') o.law = { type: 'cycle', stroke: lin ? 0.02 : 60 * deg, tRise: 0.5, tDwell1: 0.25, tReturn: 0.5, tDwell2: 0.25, reverse: L.reverse };
    if (v === 'poly5') o.law = { type: 'poly5', stroke: lin ? 0.02 : 90 * deg, duration: 1, reverse: L.reverse };
  }));
  if (L.type === 'speed') {
    if (lin) insBody.append(numF('Speed', () => L.rate * MM, (v) => (L.rate = v / MM), 'mm/s'));
    else insBody.append(numF('Speed', () => (L.rate * 60) / (2 * Math.PI), (v) => (L.rate = (v * 2 * Math.PI) / 60), 'rpm'));
  }
  if (L.type === 'oscillate') insBody.append(numF('Amplitude', () => ang(L.amp), (v) => (L.amp = toA(v)), unA), numF('Frequency', () => L.freq, (v) => (L.freq = v), 'Hz', { min: 0.0001 }));
  if (L.type === 'cycle') insBody.append(numF('Stroke', () => ang(L.stroke), (v) => (L.stroke = toA(v)), unA), numF('Rise time', () => L.tRise, (v) => (L.tRise = v), 's', { min: 0.001 }), numF('Dwell', () => L.tDwell1, (v) => (L.tDwell1 = v), 's', { min: 0 }), numF('Return time', () => L.tReturn, (v) => (L.tReturn = v), 's', { min: 0.001 }), numF('Dwell', () => L.tDwell2, (v) => (L.tDwell2 = v), 's', { min: 0 }));
  if (L.type === 'poly5') insBody.append(numF('Stroke', () => ang(L.stroke), (v) => (L.stroke = toA(v)), unA), numF('Duration', () => L.duration, (v) => (L.duration = v), 's', { min: 0.001 }));
  insBody.append(selF('Direction', L.reverse ? 'rev' : 'fwd', lin ? [['fwd', 'Extend first'], ['rev', 'Retract first']] : [['fwd', 'Counter-clockwise'], ['rev', 'Clockwise']], (v) => (L.reverse = v === 'rev')));
}
function renderMotorProps(o) {
  const lin = o.kind === 'linear';
  insBody.append(roF(lin ? 'Connects' : 'Turns', lin ? `${pName(o.a)} – ${pName(o.b)}` : `${lName(o.link)} about ${pName(o.a)}`));
  insBody.append(sec('Prescribed motion'));
  lawFields(o);
  insBody.append(sec('In forward dynamics'));
  insBody.append(selF('Acts as', o.mode, [['motion', 'Prescribed motion (servo)'], ['torque', lin ? 'Force source' : 'Torque source (motor model)']], (v) => (o.mode = v)));
  if (o.mode === 'torque') {
    if (lin) insBody.append(numF('Force', () => o.torque.F || 0, (v) => (o.torque.F = v), 'N'));
    else {
      insBody.append(selF('Torque model', o.torque.type || 'dc', [['dc', 'DC motor (stall / no-load)'], ['const', 'Constant torque']], (v) => (o.torque.type = v)));
      if ((o.torque.type || 'dc') === 'dc') insBody.append(numF('Stall torque', () => o.torque.stall, (v) => (o.torque.stall = v), 'N·m', { min: 0 }), numF('No-load speed', () => ((o.torque.noLoad || 0) * 60) / (2 * Math.PI), (v) => (o.torque.noLoad = (v * 2 * Math.PI) / 60), 'rpm', { min: 0.01 }), selF('Direction', o.torque.reverse ? 'rev' : 'fwd', [['fwd', 'Counter-clockwise'], ['rev', 'Clockwise']], (v) => (o.torque.reverse = v === 'rev')));
      else insBody.append(numF('Torque', () => o.torque.T || 0, (v) => (o.torque.T = v), 'N·m'));
    }
    insBody.append(note('Run DYNAMICS → Simulate forces to see the motion this drive produces.'));
  }
  if (S.ws !== 'design' && S.sim.frames.length > 1) insBody.append(el('div', { class: 'row' }, btn(lin ? 'Plot force' : 'Plot torque', () => setPlot([`mo:${o.id}:eff`])), btn('Plot speed', () => setPlot([`mo:${o.id}:rate`])), btn('Size this drive', () => openPanel('app:motor'))));
}
function renderDocPanel() {
  const m = S.model;
  const ls = S.lesson && LEARN.find((e) => e.id === S.lesson);
  if (ls) {
    const card = el('div', { class: 'lesson' }, el('div', { class: 'k' }, `Lesson · ${ls.cat}`), el('h4', {}, ls.title), el('p', {}, ls.concept));
    if (ls.tryThis && ls.tryThis.length) { card.append(el('div', { class: 'k' }, 'Try this')); const ol = el('ol'); for (const t of ls.tryThis) ol.append(el('li', {}, t)); card.append(ol); }
    const row = el('div', { class: 'row' });
    if (ls.plot) row.append(btn('Plot key result', () => { if (S.ws === 'design') setWorkspace('motion'); setPlot(ls.plot(S.model)); }));
    row.append(btn('Linkage check', () => { setWorkspace('analysis'); openPanel('app:linkage'); }), btn('All lessons', openLibrary));
    card.append(row);
    insBody.append(card);
  }
  insBody.append(title('Document', m.name || 'Untitled'));
  insBody.append(textF('Name', () => m.name, (v) => (m.name = v)));
  insBody.append(sec('Gravity'), chkF('Gravity on', m.gravity.on, (v) => (m.gravity.on = v)), numF('g', () => m.gravity.g, (v) => (m.gravity.g = v), 'm/s²', { min: 0 }));
  insBody.append(sec('Motion analysis'), chkF('Duration from motor', m.sim.auto, (v) => (m.sim.auto = v)));
  if (!m.sim.auto) insBody.append(numF('Duration', () => m.sim.tEnd, (v) => (m.sim.tEnd = v), 's', { min: 0.001 }));
  insBody.append(numF('Steps', () => m.sim.steps, (v) => (m.sim.steps = Math.max(10, Math.min(5000, Math.round(v)))), '', { min: 10, step: 1 }));
  insBody.append(sec('Forward dynamics'), numF('Duration', () => m.sim.dynTEnd, (v) => (m.sim.dynTEnd = v), 's', { min: 0.01 }), numF('Steps', () => m.sim.dynSteps, (v) => (m.sim.dynSteps = Math.max(20, Math.min(20000, Math.round(v)))), '', { min: 20, step: 1 }));
  const d = S.dof;
  insBody.append(sec('Model'), roF('Points / links', `${m.points.length} / ${m.links.length}`), roF('Mobility (DOF)', d ? `${d.mechDOF}` : '—'), roF('Actuators', `${m.motors.length}`));
  if (S.sim.valid && S.sim.frames.length > 1) insBody.append(roF('Last solve', `${S.sim.frames.length} steps · ${fmt(S.sim.ms, 3)} ms`));
  if (!m.links.length) insBody.append(note('Start with the Link tool (L): click two points to draw a bar. Clicking an existing point joins links with a pin. Or open the Library for a ready-made mechanism.'), el('div', { class: 'row' }, btn('Open library', openLibrary, 'p')));
}
function renderMassPanel(close) {
  const m = S.model, p = prepared();
  $('#insHead').textContent = 'Dynamics';
  insBody.append(title('Setup', 'Mass properties'));
  let tot = 0;
  for (const l of m.links) {
    const mp = p.links.find((q) => q.id === l.id).mass || { m: 0 };
    tot += mp.m;
    insBody.append(sec(l.name));
    insBody.append(selF('Material', l.material, E.MATERIALS.map((q) => [q.id, q.name]), (v) => { l.material = v; l.massMode = 'auto'; S.panel = 'mass'; }));
    insBody.append(numF('Width', () => l.width * MM, (v) => { l.width = v / MM; S.panel = 'mass'; }, 'mm', { min: 0.1 }), numF('Thickness', () => l.thick * MM, (v) => { l.thick = v / MM; S.panel = 'mass'; }, 'mm', { min: 0.1 }), roF('Mass', `${fmt(mp.m * 1000, 4)} g${l.massMode === 'manual' ? ' (entered)' : ''}`));
  }
  for (const pt of m.points.filter((q) => q.mass)) tot += pt.mass;
  insBody.append(sec('Total'), roF('Moving mass', `${fmt(tot, 4)} kg`), note('Masses come from each link’s outline, width, thickness and material. Point masses (payloads, pistons) add to points.'));
  insBody.append(el('div', { class: 'row' }, close));
}
function renderEnergyPanel(close) {
  $('#insHead').textContent = 'Dynamics';
  insBody.append(title('Check', 'Energy balance'));
  ensureSim();
  if (S.sim.frames.length < 3) { insBody.append(note('Run a motion first.'), close); return; }
  const d = dynFrames(), fr = S.sim.frames;
  const tot = d.map((q) => q.KE + q.PEg + q.PEs);
  if (S.sim.mode === 'fwd') {
    const drift = Math.max(...tot) - Math.min(...tot);
    insBody.append(note('In forward dynamics without drives, damping or external forces, total energy should stay constant: its drift measures the integration error.'), roF('Total energy drift', `${fmt(drift)} J`), roF('Max kinetic energy', `${fmt(Math.max(...d.map((q) => q.KE)))} J`));
  } else {
    let win = 0, err = 0, sc = 1e-12;
    const P = fr.map((f, i) => S.model.motors.reduce((s, mo) => s + effort(mo, d[i]) * driveRate(mo, i), 0));
    const ext = fr.map((f, i) => S.sim.sys.forces.reduce((s, fo) => s + fo.fx * f.V[2 * fo.k] + fo.fy * f.V[2 * fo.k + 1], 0) + S.sim.sys.torques.reduce((s, tq) => s + tq.T * E.linkKinematics(S.sim.sys.links[tq.li], f.P, f.V).omega, 0) - S.sim.sys.springs.reduce((s, sp) => s + (d[i].spring[sp.id] || 0) * 0, 0));
    for (let i = 1; i < fr.length - 1; i++) {
      const dE = (tot[i + 1] - tot[i - 1]) / (fr[i + 1].t - fr[i - 1].t);
      err = Math.max(err, Math.abs(P[i] + ext[i] - dE)); sc = Math.max(sc, Math.abs(P[i]), Math.abs(dE));
      win += P[i] * (fr[i + 1].t - fr[i].t);
    }
    insBody.append(note('Drive power plus the power of applied forces must equal the rate of change of kinetic + potential energy at every step. This checks the inverse-dynamics solution.'), roF('Largest mismatch', `${fmt((100 * err) / sc, 3)} % of peak power`), roF('Drive work over the run', `${fmt(win)} J`), roF('Energy change', `${fmt(tot[tot.length - 1] - tot[0])} J`));
  }
  insBody.append(el('div', { class: 'row' }, btn('Plot energies', () => setPlot(['en:ke', 'en:pe', 'en:tot'])), close));
}

function appCtx() {
  return {
    model: S.model, sys: S.sim.sys || S.sys, frames: S.sim.frames.length > 1 ? S.sim.frames : [], mode: S.sim.mode, status: S.sim.status,
    dyn: dynFrames, driveRate, mat: matOf, setPlot, saveFile, copyText, report: buildReport, setFrame: (i) => { if (S.ws === 'design') setWorkspace('motion'); stopPlay(); setFrame(i); },
    createFourBar: (o) => createFourBar(o),
  };
}
function createFourBar({ a, b, c, d, theta2, open, name, law }) {
  const t4 = E.fourBarTheta4(a, b, c, d, theta2, open);
  if (!isFinite(t4)) { toast('That linkage cannot assemble at the start angle'); return; }
  const m = NEW_MODEL();
  m.name = name;
  m.points = [
    { id: 'p1', name: 'O2', x: 0, y: 0, fixed: true }, { id: 'p2', name: 'O4', x: d, y: 0, fixed: true },
    { id: 'p3', name: 'A', x: a * Math.cos(theta2), y: a * Math.sin(theta2) }, { id: 'p4', name: 'B', x: d + c * Math.cos(t4), y: c * Math.sin(t4) },
  ];
  const w = Math.max(0.005, Math.min(0.02, d * 0.08));
  const lk = (id, nm, pts, color) => ({ id, name: nm, points: pts, color, material: 'al6061', width: w, thick: 0.004, massMode: 'auto' });
  m.links = [lk('l1', 'Input crank', ['p1', 'p3'], '#d9534f'), lk('l2', 'Coupler', ['p3', 'p4'], '#3d7bd9'), lk('l3', 'Output', ['p2', 'p4'], '#3aa65a')];
  m.motors = [{ id: 'm1', name: 'Input', kind: 'rotary', a: 'p1', b: 'p3', link: 'l1', law, mode: 'motion', torque: { type: 'dc', stall: 1, noLoad: 30 } }];
  m.view = { traces: ['p4'], vectors: ['p4'] };
  loadModel(m, 'motion');
  toast(`${name} created`);
}

// ---------------------------------------------------------------- report
function buildReport() {
  const m = S.model, d = S.dof, now = new Date();
  ensureSim();
  const L = [];
  L.push(`# ${m.name || 'Mechanism'} — engineering summary`, '', `Generated ${now.toLocaleDateString()} ${now.toLocaleTimeString()} with Machinery Lab.`, '');
  if (m.description) L.push(m.description, '');
  L.push('## Mobility', '', `- Degrees of freedom (Jacobian rank): ${d.mechDOF}`, `- Actuators: ${m.motors.length}`, `- Redundant constraints: ${d.redundant}`, `- Status: ${S.sim.status.ok ? 'motion solved over the full run' : S.sim.status.message}`, '');
  L.push('## Bodies', '', '| Link | Points | Length (mm) | Material | Section (mm) | Mass (g) |', '|---|---|---|---|---|---|');
  const p = prepared();
  for (const l of m.links) {
    const a = pById(l.points[0]), b = pById(l.points[1]);
    L.push(`| ${l.name} | ${l.points.map(pName).join('–')} | ${fmt(Math.hypot(b.x - a.x, b.y - a.y) * MM, 5)} | ${matOf(l.material).name} | ${fmt(l.width * MM, 3)} × ${fmt(l.thick * MM, 3)} | ${fmt((p.links.find((q) => q.id === l.id).mass?.m || 0) * 1000, 4)} |`);
  }
  L.push('');
  if (m.motors.length) {
    L.push('## Actuators', '');
    const dyn = S.sim.frames.length > 1 ? dynFrames() : null;
    for (const mo of m.motors) {
      const law = mo.law;
      const lawTxt = law.type === 'speed' ? (mo.kind === 'linear' ? `${fmt(law.rate * MM)} mm/s` : `${fmt((law.rate * 60) / (2 * Math.PI))} rpm`) : law.type === 'oscillate' ? `oscillate ±${mo.kind === 'linear' ? fmt(law.amp * MM) + ' mm' : fmt(law.amp / deg) + '°'} at ${fmt(law.freq)} Hz` : law.type === 'cycle' ? `rise–dwell–return, stroke ${mo.kind === 'linear' ? fmt(law.stroke * MM) + ' mm' : fmt(law.stroke / deg) + '°'}` : `smooth move ${mo.kind === 'linear' ? fmt(law.stroke * MM) + ' mm' : fmt(law.stroke / deg) + '°'} in ${fmt(law.duration)} s`;
      let line = `- **${mo.name}** (${mo.kind}), ${lawTxt}`;
      if (dyn) {
        const T = dyn.map((q) => effort(mo, q)).filter(isFinite), Pw = dyn.map((q, i) => effort(mo, q) * driveRate(mo, i)).filter(isFinite);
        const pk = Math.max(...T.map(Math.abs)), rm = Math.sqrt(T.reduce((s, v) => s + v * v, 0) / T.length);
        line += `: peak ${mo.kind === 'linear' ? 'force' : 'torque'} ${fmt(pk)} ${mo.kind === 'linear' ? 'N' : 'N·m'}, RMS ${fmt(rm)}, peak power ${fmt(Math.max(...Pw.map(Math.abs)))} W`;
      }
      L.push(line);
    }
    L.push('');
  }
  const fb = detectFourBar(m, S.sys);
  if (fb) {
    const gr = E.grashof([fb.a, fb.b, fb.c, fb.d]);
    L.push('## Four-bar', '', `- a = ${fmt(fb.a * MM)} mm, b = ${fmt(fb.b * MM)} mm, c = ${fmt(fb.c * MM)} mm, d = ${fmt(fb.d * MM)} mm`, `- Grashof condition: ${gr.type} (S + L = ${fmt((gr.S + gr.L) * MM)}, P + Q = ${fmt((gr.P + gr.Q) * MM)})`, '');
  }
  if (S.sim.frames.length > 1) {
    L.push('## Kinematics over the run', '');
    for (const id of new Set([...(m.view.traces || []), ...(m.view.vectors || [])])) {
      const v = channelValues(`pt:${id}:v`), a = channelValues(`pt:${id}:a`);
      if (v) L.push(`- Point ${pName(id)}: max speed ${fmt(Math.max(...v))} mm/s, max acceleration ${fmt(Math.max(...a))} mm/s²`);
    }
    L.push('');
  }
  L.push('## Method', '', 'Planar multibody model in natural coordinates: rigid links, pin joints, sliders and gear meshes as constraint equations solved by Newton–Raphson; velocities and accelerations from the constraint Jacobian; inverse dynamics with Lagrange multipliers for drive efforts and joint forces. Friction is not modelled.', '');
  return L.join('\n');
}

// ---------------------------------------------------------------- timeline
let playRAF = 0, playLast = 0, playT = 0;
function play(on = !S.playing) {
  if (on && S.ws === 'design') setWorkspace('motion');
  ensureSim();
  if (S.sim.frames.length < 2) { S.playing = false; updatePlayBtn(); if (on) toast(S.sim.status.message || 'Nothing to animate yet'); return; }
  S.playing = on;
  updatePlayBtn();
  cancelAnimationFrame(playRAF);
  if (!on) return;
  playLast = performance.now();
  // with loop off, Play at the last frame starts again from the beginning instead of doing nothing
  if (!S.loop && S.frame >= S.sim.frames.length - 1) setFrame(0);
  playT = S.sim.frames[S.frame].t;
  const fr = S.sim.frames, T = fr[fr.length - 1].t;
  const step = (now) => {
    if (!S.playing) return;
    playT += ((now - playLast) / 1000) * S.speed;
    playLast = now;
    if (playT > T) { if (S.loop) playT = playT % T; else { playT = T; S.playing = false; updatePlayBtn(); } }
    let i = Math.round((playT / T) * (fr.length - 1));
    i = Math.max(0, Math.min(fr.length - 1, i));
    if (i !== S.frame) setFrame(i);
    if (S.playing) playRAF = requestAnimationFrame(step);
  };
  playRAF = requestAnimationFrame(step);
}
function stopPlay() { S.playing = false; cancelAnimationFrame(playRAF); updatePlayBtn(); }
function updatePlayBtn() { $('#play').innerHTML = S.playing ? '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>' : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>'; }
function updateTimelineReadout() {
  const fr = S.sim.frames[S.frame];
  let txt = S.ws === 'design' ? '<b>Design pose</b>' : `<b>t ${fr ? fr.t.toFixed(3) : '0.000'} s</b>`;
  if (fr && S.ws !== 'design' && S.model.motors.length) {
    const mo = S.model.motors[0];
    const v = motorInput(mo, fr);
    txt += mo.kind === 'linear' ? ` · ${fmt(v * MM, 5)} mm` : ` · ${fmt((((v / deg) % 360) + 360) % 360, 4)}°`;
  }
  $('#tlRead').innerHTML = txt;
  plot.cursor(S.frame);
  if (S.sel && S.ws !== 'design' && !S.panel && !S.playing) renderInspectorValues();
}
$('#play').addEventListener('click', () => play());
$('#bPrev').addEventListener('click', () => { stopPlay(); setFrame(S.frame - 1); });
$('#bNext').addEventListener('click', () => { stopPlay(); setFrame(S.frame + 1); });
$('#bFirst').addEventListener('click', () => { stopPlay(); setFrame(0); });
$('#bLoop').addEventListener('click', () => { S.loop = !S.loop; $('#bLoop').classList.toggle('on', S.loop); });
$('#speed').addEventListener('change', (e) => { S.speed = +e.target.value; });
$('#scrub').addEventListener('input', (e) => { stopPlay(); if (S.ws === 'design') setWorkspace('motion'); setFrame(+e.target.value); });
$('#bRes').addEventListener('click', () => { if (S.ws === 'design') setWorkspace('motion'); else openResults(!$('#res').classList.contains('open')); });
$('#xAxis').addEventListener('change', (e) => { S.xAxis = e.target.value; renderPlot(); });
$('#bAddCh').addEventListener('click', () => {
  ensureSim();
  const chs = channels();
  if (!chs.length) return;
  const used = new Set(S.plotKeys || []);
  const next = chs.find((c) => !used.has(c.key) && c.key.endsWith(':v')) || chs.find((c) => !used.has(c.key));
  S.plotKeys = [...(S.plotKeys || []), next.key];
  renderChanList(); renderPlot();
});
$('#bCsv').addEventListener('click', () => exportCsv(false));
$('#bCsvAll').addEventListener('click', () => exportCsv(true));
{ // results panel resize
  const grip = $('#resGrip');
  let y0 = 0, h0 = 0;
  grip.addEventListener('pointerdown', (e) => { y0 = e.clientY; h0 = $('#res').offsetHeight; grip.setPointerCapture(e.pointerId); });
  grip.addEventListener('pointermove', (e) => { if (!grip.hasPointerCapture(e.pointerId)) return; const h = Math.max(120, Math.min(innerHeight * 0.6, h0 - (e.clientY - y0))); $('#res').style.setProperty('--rh', h + 'px'); });
}

// ---------------------------------------------------------------- status
function setStatus(t) { $('#stSolve').textContent = t; }
function setStatusXY(t) { $('#stXY').textContent = t; }
function renderStatus() {
  const d = S.dof, el2 = $('#stDof');
  let col = '#9aa3ae', txt = 'Empty: draw a link (L)';
  if (d && S.model.links.length) {
    if (d.driverConflict > 0) { col = '#e5484d'; txt = `Over-driven: ${d.driverConflict} actuator${d.driverConflict > 1 ? 's' : ''} too many`; }
    else if (d.mechDOF === 0) { col = '#d98a00'; txt = 'DOF 0 · structure, it cannot move'; }
    else if (d.freeDOF === 0) { col = '#1e9e5a'; txt = `DOF ${d.mechDOF} · fully driven`; }
    else if (d.drivers === 0 && S.sim.mode === 'fwd' && S.ws !== 'design') { col = '#1f7aff'; txt = `DOF ${d.mechDOF} · moving freely under forces`; }
    else if (d.drivers === 0) { col = '#d98a00'; txt = `DOF ${d.mechDOF} · add ${d.mechDOF === 1 ? 'a motor' : d.mechDOF + ' actuators'}`; }
    else { col = '#d98a00'; txt = `DOF ${d.mechDOF} · ${d.freeDOF} not driven`; }
    if (d.redundant) txt += ` · ${d.redundant} redundant`;
  }
  el2.querySelector('i').style.background = col;
  el2.querySelector('b').textContent = txt;
  if (S.ws === 'design') setStatus(S.sys.warnings[0] || '');
  else if (S.sim.valid) setStatus(S.sim.status.ok ? `${S.sim.mode === 'fwd' ? 'Forward dynamics' : 'Kinematics'} · ${S.sim.frames.length} steps · ${fmt(S.sim.ms || 0, 3)} ms` : S.sim.status.message);
}
function updateUndoButtons() { $('#bUndo').disabled = !S.undo.length; $('#bRedo').disabled = !S.redo.length; }

// ---------------------------------------------------------------- popups, dialogs, toasts
let toastTimer = 0;
function toast(msg, ms = 2600) {
  let t = document.querySelector('.toast');
  if (!t) { t = el('div', { class: 'toast', role: 'status' }); document.body.append(t); }
  t.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), ms);
}
function closePops() { document.querySelectorAll('.pop').forEach((p) => p.remove()); }
function popMenu(x, y, items) {
  closePops();
  const p = el('div', { class: 'pop', role: 'menu' });
  for (const it of items) {
    if (it === '-') { p.append(el('hr')); continue; }
    const [label, fn, key] = it;
    const b = el('button', { role: 'menuitem' }, label, key ? el('kbd', {}, key) : null);
    b.addEventListener('click', () => { closePops(); fn(); });
    p.append(b);
  }
  document.body.append(p);
  const r = p.getBoundingClientRect();
  p.style.left = Math.min(x, innerWidth - r.width - 8) + 'px';
  p.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
  p.querySelector('button')?.focus();
  setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (!e.target.closest('.pop')) closePops(); document.removeEventListener('pointerdown', off, true); }, true), 0);
}
function dialog(titleTxt, body, footer = []) {
  const back = el('div', { class: 'dlg-back' });
  const close = () => back.remove();
  const x = el('button', { 'aria-label': 'Close', onclick: close }, '✕');
  const d = el('div', { class: 'dlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': titleTxt }, el('header', {}, el('h2', {}, titleTxt), x), el('div', { class: 'db' }, body), footer.length ? el('footer', {}, ...footer) : null);
  back.append(d);
  back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
  back.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.body.append(back);
  setTimeout(() => (d.querySelector('input,button.card,button') || x).focus(), 0);
  return { close, el: d };
}
// Library thumbnails: the real model, solved part-way through its cycle, drawn by the themed renderer with its paths.
const thumbCache = new Map();
function thumbImg(ex, m) {
  const key = ex.id + '|' + themeId();
  if (!thumbCache.has(key)) {
    let url = '';
    try {
      m = normalize(m || ex.build());
      const sys = E.compile(prepared(m));
      let pose = Float64Array.from(sys.P0), traces = [];
      const per = m.motors.map((q) => E.lawPeriod(q.law)).filter((v) => v > 0);
      if (m.motors.length && per.length) {
        const run = E.runKinematics(sys, { tEnd: Math.max(...per), steps: 72 });
        const fr = run.frames;
        if (fr.length > 2) {
          pose = fr[Math.floor(fr.length * 0.3)].P;
          traces = (m.view.traces || []).map((id) => { const kk = sys.idx.get(id); return kk === undefined ? null : { pts: fr.map((f) => [f.P[2 * kk], f.P[2 * kk + 1]]) }; }).filter(Boolean);
        }
      }
      const pos = (id) => { const kk = sys.idx.get(id); return kk === undefined ? null : [pose[2 * kk], pose[2 * kk + 1]]; };
      const Wc = 400, Hc = 230, c = document.createElement('canvas');
      c.width = Wc * 2; c.height = Hc * 2;
      const g = c.getContext('2d');
      g.scale(2, 2);
      const th = view.theme;
      g.fillStyle = th.paper; g.fillRect(0, 0, Wc, Hc);
      const b = sceneBounds(m, pos, traces);
      const cam = fitCam([b[0], b[1] - (b[3] - b[1]) * 0.08, b[2], b[3]], Wc, Hc, 0.1);
      drawScene(g, { model: m, pos, traces }, cam, th, { grid: true, W: Wc, H: Hc, gridStep: niceGrid(Math.max(b[2] - b[0], b[3] - b[1])), k: 0.72 });
      url = c.toDataURL('image/png');
    } catch (e) { console.warn('thumb', ex.id, e); }
    thumbCache.set(key, url);
  }
  const url = thumbCache.get(key);
  return url ? `<img class="thumb" src="${url}" alt="" width="400" height="230">` : '<div class="thumb"></div>';
}
function niceGrid(extent) { const r = extent / 12, p = 10 ** Math.floor(Math.log10(r)); return [1, 2, 5, 10].map((q) => q * p).find((v) => v >= r) || 10 * p; }
function openExamples() {
  const wrap = el('div');
  wrap.append(note('Ready-made mechanisms to start from, from linkages to gears, hydraulics and dynamics. Loading one replaces the current model (Undo brings it back).'));
  const grid = el('div', { class: 'lib' });
  for (const ex of LIBRARY) {
    const m = ex.build();
    const c = el('button', { class: 'card' });
    c.innerHTML = `${thumbImg(ex, m)}<b>${esc(ex.title)}</b><span>${esc(ex.text)}</span>`;
    c.addEventListener('click', () => { dlg.close(); openExample(ex); });
    grid.append(c);
  }
  wrap.append(grid);
  const dlg = dialog(`Library: ${LIBRARY.length} example mechanisms`, wrap);
}
// ---------------------------------------------------------------- welcome
const WELCOME_KEY = 'machinerylab.v1.welcome';
const WIC = {
  new: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M12 12v6M9 15h6"/></svg>',
  learn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 9v6"/></svg>',
  lib: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',
  open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 7h6l2 2h10v10H3z"/></svg>',
};
// A mechanism running in a canvas, drawn by the themed renderer (welcome screen hero).
function liveMechanism(canvas, ex) {
  const m = normalize(ex.build());
  const sys = E.compile(prepared(m));
  const per = Math.max(...m.motors.map((q) => E.lawPeriod(q.law)).filter((v) => v > 0), 1);
  const fr = E.runKinematics(sys, { tEnd: per, steps: 120 }).frames;
  const traces = (m.view.traces || []).map((id) => { const k = sys.idx.get(id); return k === undefined ? null : { pts: fr.map((f) => [f.P[2 * k], f.P[2 * k + 1]]) }; }).filter(Boolean);
  let raf = 0, t0 = performance.now();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frame = () => {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (W && H) {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      const g = canvas.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const i = still ? Math.floor(fr.length * 0.3) : Math.floor((((performance.now() - t0) / 1000 / (per * 1.6)) % 1) * (fr.length - 1));
      const P = fr[i].P, pos = (id) => { const k = sys.idx.get(id); return k === undefined ? null : [P[2 * k], P[2 * k + 1]]; };
      const all = fr.filter((_, q) => q % 6 === 0).map((f) => sceneBounds(m, (id) => { const k = sys.idx.get(id); return k === undefined ? null : [f.P[2 * k], f.P[2 * k + 1]]; }, traces));
      const b = [Math.min(...all.map((q) => q[0])), Math.min(...all.map((q) => q[1])), Math.max(...all.map((q) => q[2])), Math.max(...all.map((q) => q[3]))];
      drawScene(g, { model: m, pos, traces }, fitCam(b, W, H, 0.1), view.theme, { grid: false, W, H, k: 0.9 });
    }
    if (!still) raf = requestAnimationFrame(frame);
  };
  frame();
  return () => cancelAnimationFrame(raf);
}
function openWelcome(hasSaved) {
  const back = el('div', { class: 'dlg-back wel-back' });
  let stop = () => {};
  const close = () => { stop(); back.remove(); };
  const d = el('div', { class: 'wel2', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Welcome to Machinery Lab' });
  const th = view.theme;
  const left = el('section', { class: 'w-hero' });
  left.innerHTML = `<div class="w-k"><img class="w-kfu kfu-ivory" src="kfu-ivory.png" alt="King Faisal University"><img class="w-kfu kfu-brutal" src="kfu-brutal.png" alt="King Faisal University">Machinery Lab · Studio</div><h1>Design machines<br>that move.</h1><p>Draw a linkage, drive it, and see every velocity, force and stress, with the theory behind each mechanism.</p><canvas class="w-live" aria-label="Animated Jansen walking leg"></canvas><div class="w-cap">Jansen walking leg, solved live</div>`;
  const right = el('section', { class: 'w-main' });
  const row = (icon, ttl, text, key, fn, primary) => {
    const b = el('button', { class: 'w-row' + (primary ? ' pri' : '') });
    b.innerHTML = `<span class="w-ic">${icon}</span><span class="w-tx"><b>${ttl}</b><span>${text}</span></span><kbd>${key}</kbd><span class="w-go">→</span>`;
    b.addEventListener('click', () => { close(); fn(); });
    return b;
  };
  right.append(el('div', { class: 'w-h' }, 'Start'));
  const rows = el('div', { class: 'w-rows' },
    row(WIC.new, 'New mechanism', 'An empty drawing board with a four-step project flow: Design, Motion, Dynamics, Report.', 'N', () => newMechanism(), true),
    row(WIC.learn, 'Learn', `${LEARN.length} classic mechanisms with lessons, theory and equations.`, 'L', openLibrary),
    row(WIC.lib, 'Library', `${LIBRARY.length} ready-made machines to start from: engines, grippers, gears, a walking leg.`, 'B', openExamples));
  right.append(rows);
  right.append(el('div', { class: 'w-h' }, hasSaved ? 'Recent' : 'Or'));
  const recent = el('div', { class: 'w-recent' });
  if (hasSaved) {
    const r = el('button', { class: 'w-card' });
    r.innerHTML = `<span class="w-ic">${WIC.open}</span><span class="w-tx"><b>${esc(S.model.name || 'Untitled mechanism')}</b><span>${S.model.links.length} parts · ${S.model.motors.length} drives · last opened in ${esc(S.ws)}</span></span><span class="w-go">Continue →</span>`;
    r.addEventListener('click', close);
    recent.append(r);
  }
  const op = el('button', { class: 'w-card small' });
  op.innerHTML = `<span class="w-ic">${WIC.open}</span><span class="w-tx"><b>Open a project file…</b><span>A saved .json project, from this browser or your computer</span></span>`;
  op.addEventListener('click', () => { close(); openProjects(); });
  recent.append(op);
  right.append(recent);
  const foot = el('footer', { class: 'w-foot' });
  const pick = el('div', { class: 'w-themes', role: 'radiogroup', 'aria-label': 'Theme' });
  for (const id of ['ivory', 'brutal']) {
    const T = THEMES[id];
    const b = el('button', { class: 'w-theme', role: 'radio', 'aria-checked': String(themeId() === id), 'data-t': id });
    b.innerHTML = `<span class="w-sw">${T.swatches.slice(0, 4).map((c) => `<i style="background:${c}"></i>`).join('')}</span><span><b>${T.label}</b><small>${T.sub}</small></span>`;
    b.addEventListener('click', () => { setTheme(id); pick.querySelectorAll('.w-theme').forEach((q) => q.setAttribute('aria-checked', String(q.dataset.t === id))); stop(); stop = liveMechanism(left.querySelector('canvas'), LIBRARY.find((x) => x.id === 'jansen') || LIBRARY[0]); });
    pick.append(b);
  }
  const cb = el('input', { type: 'checkbox' });
  cb.checked = LS.get(WELCOME_KEY) !== 'off';
  cb.addEventListener('change', () => LS.set(WELCOME_KEY, cb.checked ? 'on' : 'off'));
  const x = el('button', { class: 'w-x', 'aria-label': 'Close', title: 'Close (Esc)' }, '✕');
  x.addEventListener('click', close);
  foot.append(pick, el('label', { class: 'w-chk' }, cb, 'Show at startup'));
  // credits: where it was made
  const credits = el('div', { class: 'w-credits' });
  credits.innerHTML = 'Developed at <b>King Faisal University</b><br>Mechanical Engineering Department · Class of 2024<br>Support: <a href="mailto:224035612@student.kfu.edu.sa?subject=Machinery%20Lab%20Studio" target="_blank" rel="noopener">224035612@student.kfu.edu.sa</a>';
  right.append(foot, credits);
  d.append(left, right, x);
  back.append(d);
  back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
  back.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.target.tagName !== 'INPUT' && !e.ctrlKey && !e.metaKey) { const k = e.key.toLowerCase(); if (k === 'n') { close(); newMechanism(); } else if (k === 'l') { close(); openLibrary(); } else if (k === 'b') { close(); openExamples(); } }
  });
  document.body.append(back);
  void th;
  stop = liveMechanism(left.querySelector('canvas'), LIBRARY.find((q) => q.id === 'jansen') || LIBRARY[0]);
  setTimeout(() => rows.querySelector('button').focus(), 0);
}
function newMechanism() {
  const m = NEW_MODEL();
  loadModel(m, 'design');
  showFlow();
}

// ---------------------------------------------------------------- spur gear generator (parameters, live preview, place by click)
const GW = { type: 'pair', pa: 20, module: 2, N1: 18, N2: 36, face: 8, bore: 6, backlash: 0.05, fillet: 0.38, angle: 0, drive: true, rpm: 30, mesh: null };
function gearGeometry(o) {
  const m = o.module, phi = (o.pa * Math.PI) / 180;
  const g = (N, internal) => ({ N, d: m * N, db: m * N * Math.cos(phi), da: internal ? m * (N - 2) : m * (N + 2), df: internal ? m * (N + 2.5) : m * (N - 2.5) });
  const g1 = g(o.N1, false), g2 = g(o.N2, o.type === 'internal');
  const C = o.type === 'internal' ? (m * (o.N2 - o.N1)) / 2 : (m * (o.N1 + o.N2)) / 2;
  let mp = NaN;
  if (o.type !== 'internal') mp = (Math.sqrt((g1.da / 2) ** 2 - (g1.db / 2) ** 2) + Math.sqrt((g2.da / 2) ** 2 - (g2.db / 2) ** 2) - C * Math.sin(phi)) / (Math.PI * m * Math.cos(phi));
  else mp = (Math.sqrt((g1.da / 2) ** 2 - (g1.db / 2) ** 2) - Math.sqrt((g2.da / 2) ** 2 - (g2.db / 2) ** 2) + C * Math.sin(phi)) / (Math.PI * m * Math.cos(phi));
  const Nmin = Math.ceil(2 / Math.sin(phi) ** 2);
  return { g1, g2, C, mp, pc: Math.PI * m, s: (Math.PI * m) / 2 - o.backlash / 2, ratio: o.N2 / o.N1, Nmin };
}
function gearBodiesOf(m) { return gearBodies(m).filter((b) => b.link && !b.internal && !b.belt); }
function openGearWizard() {
  if (document.querySelector('.gw')) return;
  if (S.ws !== 'design') setWorkspace('design');
  const o = GW;
  const existing = gearBodiesOf(S.model);
  if (o.type === 'mesh' && !existing.length) o.type = 'pair';
  const wrap = el('div', { class: 'gw' });
  const form = el('div', { class: 'gw-form' }), prev = el('div', { class: 'gw-prev' });
  const cv = el('canvas', { class: 'gw-cv', 'aria-label': 'Gear preview' });
  const table = el('table', { class: 'kv gw-tbl' });
  prev.append(cv, table);
  wrap.append(form, prev);
  const sel = (id, label, val, opts) => `<div class="fld"><label for="${id}">${label}</label><select id="${id}">${opts.map(([v, t]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
  const numf = (id, label, val, unit, step = 'any', min = '') => `<div class="fld"><label for="${id}">${label}</label><div class="u"><input type="number" id="${id}" value="${val}" step="${step}" ${min !== '' ? `min="${min}"` : ''}><span>${unit}</span></div></div>`;
  const draw = () => {
    form.innerHTML = `<div class="gw-sec">Type</div>${sel('gwType', 'Gear set', o.type, [['pair', 'Spur gear pair'], ['internal', 'Internal: ring + pinion'], ...(existing.length ? [['mesh', 'Mesh with an existing gear']] : [])])}
      ${o.type === 'mesh' ? sel('gwMesh', 'Existing gear', o.mesh || existing[0].key, existing.map((b) => [b.key, `${lName(b.link)} · ${b.N}T`])) : ''}
      <div class="gw-sec">Standard · metric</div>${sel('gwPa', 'Pressure angle', o.pa, [[14.5, '14.5°'], [20, '20° (standard)'], [25, '25°']])}
      ${o.type === 'mesh' ? '' : numf('gwM', 'Module m', o.module, 'mm', 0.25, 0.1)}
      ${o.type === 'mesh' ? '' : numf('gwN1', o.type === 'internal' ? 'Pinion teeth' : 'Gear 1 teeth', o.N1, 'T', 1, 6)}
      ${numf('gwN2', o.type === 'internal' ? 'Ring teeth' : o.type === 'mesh' ? 'New gear teeth' : 'Gear 2 teeth', o.N2, 'T', 1, 6)}
      <div class="gw-sec">Body</div>${numf('gwFace', 'Face width', o.face, 'mm', 0.5, 0.5)}${numf('gwBore', 'Bore Ø', o.bore, 'mm', 0.5, 0)}${numf('gwBl', 'Backlash', o.backlash, 'mm', 0.01, 0)}${numf('gwFil', 'Root fillet', o.fillet, '× m', 0.01, 0)}
      <div class="gw-sec">Placement & drive</div>${numf('gwAng', o.type === 'internal' ? 'Pinion direction' : 'Direction to gear 2', o.angle, '°', 5)}
      <div class="fld"><label for="gwDrive">Add a motor</label><input type="checkbox" id="gwDrive" ${o.drive ? 'checked' : ''}></div>${o.drive ? numf('gwRpm', o.type === 'mesh' ? 'Speed (new gear)' : 'Speed (gear 1)', o.rpm, 'rpm', 1) : ''}`;
    renderPrev();
  };
  const readForm = () => {
    const v = (id, d) => { const e = form.querySelector('#' + id); const x = e ? parseFloat(e.value) : NaN; return isFinite(x) ? x : d; };
    const t = form.querySelector('#gwType'); if (t) o.type = t.value;
    const ms = form.querySelector('#gwMesh'); if (ms) o.mesh = ms.value;
    o.pa = v('gwPa', o.pa); o.module = Math.max(0.1, v('gwM', o.module));
    o.N1 = Math.max(6, Math.round(v('gwN1', o.N1))); o.N2 = Math.max(6, Math.round(v('gwN2', o.N2)));
    if (o.type === 'internal' && o.N2 < o.N1 + 8) o.N2 = o.N1 + 8;
    o.face = Math.max(0.5, v('gwFace', o.face)); o.bore = Math.max(0, v('gwBore', o.bore)); o.backlash = Math.max(0, v('gwBl', o.backlash)); o.fillet = Math.max(0, v('gwFil', o.fillet));
    o.angle = v('gwAng', o.angle); o.drive = !!form.querySelector('#gwDrive')?.checked; o.rpm = v('gwRpm', o.rpm);
    if (o.type === 'mesh') { const b = existing.find((q) => q.key === (o.mesh || existing[0].key)) || existing[0]; o.mesh = b.key; o.module = +((2000 * b.r) / b.N).toFixed(4); o.N1 = b.N; }
  };
  let t0 = performance.now(), raf = 0;
  function renderPrev() {
    const geo = gearGeometry(o);
    const rows = [['Pitch Ø d', `${fmt(geo.g1.d, 4)} / ${fmt(geo.g2.d, 4)} mm`], ['Base Ø d_b', `${fmt(geo.g1.db, 4)} / ${fmt(geo.g2.db, 4)} mm`], [o.type === 'internal' ? 'Tip Ø (ring inner)' : 'Outside Ø d_a', `${fmt(geo.g1.da, 4)} / ${fmt(geo.g2.da, 4)} mm`], ['Root Ø d_f', `${fmt(geo.g1.df, 4)} / ${fmt(geo.g2.df, 4)} mm`], ['Circular pitch p', `${fmt(geo.pc, 4)} mm`], ['Tooth thickness', `${fmt(geo.s, 4)} mm`], ['Centre distance C', `${fmt(geo.C, 5)} mm`], ['Ratio', `${fmt(geo.ratio, 4)} : 1 (${o.type === 'internal' ? 'same' : 'opposite'} direction)`], ['Contact ratio', `${fmt(geo.mp, 3)} ${geo.mp >= 1.2 ? '<span class="pill ok">OK</span>' : '<span class="pill warn">low</span>'}`]];
    const under = Math.min(o.N1, o.type === 'internal' ? Infinity : o.N2) < geo.Nmin;
    rows.push(['Undercut', under ? `<span class="pill warn">below ${geo.Nmin} T</span>` : '<span class="pill ok">none</span>']);
    table.innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
  }
  const anim = () => {
    const W = cv.clientWidth, H = cv.clientHeight;
    if (W && H) {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const geo = gearGeometry(o), m = o.module / 1000, phi = (o.pa * Math.PI) / 180;
      const r1 = (geo.g1.d / 2000), r2 = (geo.g2.d / 2000), C = geo.C / 1000, a = (o.angle * Math.PI) / 180;
      const c1 = [0, 0], c2 = o.type === 'internal' ? [0, 0] : [C * Math.cos(a), C * Math.sin(a)];
      const p1 = o.type === 'internal' ? [-C * Math.cos(a) * -1, C * Math.sin(a)] : c1;
      const ext = o.type === 'internal' ? r2 * 1.3 : 0;
      const xs = o.type === 'internal' ? [-ext, ext] : [c1[0] - r1 - m * 2, c1[0] + r1 + m * 2, c2[0] - r2 - m * 2, c2[0] + r2 + m * 2];
      const ys = o.type === 'internal' ? [-ext, ext] : [c1[1] - r1 - m * 2, c1[1] + r1 + m * 2, c2[1] - r2 - m * 2, c2[1] + r2 + m * 2];
      const cam = fitCam([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], W, H, 0.08);
      const th = view.theme, rot = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ((performance.now() - t0) / 1000) * 0.5;
      const pin = o.type === 'internal' ? p1 : c1;
      // a small model just for drawing: two gear bodies with fixed axes
      const mdl = { points: [{ id: 'a', x: pin[0], y: pin[1], fixed: true }, { id: 'ar', x: pin[0] + r1 * 0.5, y: pin[1] }, { id: 'b', x: c2[0], y: c2[1], fixed: true }, { id: 'br', x: c2[0] + r2 * 0.5, y: c2[1] }],
        links: [{ id: 'A', points: ['a', 'ar'], color: '#d9534f' }, { id: 'B', points: ['b', 'br'], color: '#3d7bd9' }],
        gears: [{ kind: o.type === 'internal' ? 'internal' : 'external', linkA: 'A', linkB: 'B', NA: o.N1, NB: o.N2, axisA: 'a', axisB: 'b', pa: o.pa }], sliders: [], motors: [], springs: [], forces: [], torques: [] };
      const w1 = rot, w2 = o.type === 'internal' ? rot * (o.N1 / o.N2) : -rot * (o.N1 / o.N2);
      const pos = (id) => { const P = mdl.points.find((q) => q.id === id); if (id === 'ar') return [pin[0] + r1 * 0.5 * Math.cos(w1), pin[1] + r1 * 0.5 * Math.sin(w1)]; if (id === 'br') return [c2[0] + r2 * 0.5 * Math.cos(w2), c2[1] + r2 * 0.5 * Math.sin(w2)]; return [P.x, P.y]; };
      drawScene(g, { model: mdl, pos }, cam, th, { grid: true, W, H, gridStep: m * 5, k: 0.8 });
      // base circles and line of action at the pitch point
      g.save(); g.strokeStyle = th.dim; g.lineWidth = 0.8; g.setLineDash([3, 3]);
      for (const [c, rb] of [[pin, geo.g1.db / 2000], [c2, geo.g2.db / 2000]]) { g.beginPath(); g.arc(cam.X(c[0]), cam.Y(c[1]), rb * cam.z, 0, 2 * Math.PI); g.stroke(); }
      g.restore();
      void phi;
    }
    raf = requestAnimationFrame(anim);
  };
  form.addEventListener('change', () => { readForm(); draw(); });
  form.addEventListener('input', (e) => { if (e.target.type === 'number') { readForm(); renderPrev(); } });
  draw();
  const placeBtn = btn(o.type === 'mesh' ? 'Add gear' : 'Place in view', () => { readForm(); dlg.close(); if (o.type === 'mesh') createGears(null); else startGearPlace(); }, 'p');
  const origin = btn('Create at origin', () => { readForm(); dlg.close(); createGears([0, 0]); });
  const dlg = dialog('Spur gear', wrap, [origin, placeBtn]);
  const oldClose = dlg.close;
  dlg.el.closest('.dlg').classList.add('gw-dlg');
  requestAnimationFrame(anim);
  const obs = new MutationObserver(() => { if (!document.body.contains(cv)) { cancelAnimationFrame(raf); obs.disconnect(); } });
  obs.observe(document.body, { childList: true, subtree: true });
  void oldClose;
}
function startGearPlace() {
  setTool('select');
  S.tool = 'gearplace'; S.toolState = {};
  $('#hint').innerHTML = '<b>Spur gear</b>: click to place the centre of gear 1. Esc cancels.';
  vpEl.style.cursor = 'crosshair';
}
function gearGhost(w) {
  const o = GW, geo = gearGeometry(o), a = (o.angle * Math.PI) / 180;
  const r1 = geo.g1.d / 2000, r2 = geo.g2.d / 2000, C = geo.C / 1000, m = o.module / 1000;
  if (o.type === 'internal') return { gear: [{ x: w[0], y: w[1], r: r2, ro: r2 + 1.6 * m }, { x: w[0] + C * Math.cos(a), y: w[1] + C * Math.sin(a), r: r1, ro: r1 + m }], dots: [{ x: w[0], y: w[1] }] };
  return { gear: [{ x: w[0], y: w[1], r: r1, ro: r1 + m }, { x: w[0] + C * Math.cos(a), y: w[1] + C * Math.sin(a), r: r2, ro: r2 + m }], dots: [{ x: w[0], y: w[1] }] };
}
function createGears(at) {
  const o = GW, geo = gearGeometry(o), a = (o.angle * Math.PI) / 180;
  const mm = (v) => v / 1000;
  commit((m) => {
    const mkGear = (name, cx, cy, r, color, axisId) => {
      const c = axisId || newPoint(m, cx, cy, true);
      const ref = newPoint(m, cx + r * 0.55 * Math.cos(a + 0.6), cy + r * 0.55 * Math.sin(a + 0.6));
      const id = nid('l');
      m.links.push({ id, name: nextName(name, m.links), points: [c, ref], color, material: 'steel', width: Math.max(0.004, r * 0.25), thick: mm(o.face), massMode: 'auto' });
      return { link: id, axis: c, ref };
    };
    let A, B, kind = 'external';
    if (o.type === 'mesh') {
      const b = gearBodiesOf(m).find((q) => q.key === o.mesh) || gearBodiesOf(m)[0];
      const C = (mm(o.module) * (b.N + o.N2)) / 2, c = b.c;
      A = { link: b.link, axis: b.axis };
      B = mkGear('Gear', c[0] + C * Math.cos(a), c[1] + C * Math.sin(a), mm((o.module * o.N2) / 2), '#3d7bd9');
      m.gears.push({ id: nid('g'), name: nextName('Gear pair', m.gears), kind, linkA: A.link, linkB: B.link, NA: b.N, NB: o.N2, carrier: null, axisA: A.axis, axisB: B.axis, module: o.module, pa: o.pa, face: o.face });
    } else if (o.type === 'internal') {
      const C = mm(geo.C), r2 = mm(geo.g2.d / 2), r1 = mm(geo.g1.d / 2);
      B = mkGear('Ring gear', at[0], at[1], r2, '#3d7bd9');
      A = mkGear('Pinion', at[0] + C * Math.cos(a), at[1] + C * Math.sin(a), r1, '#d9534f');
      kind = 'internal';
      m.gears.push({ id: nid('g'), name: nextName('Gear pair', m.gears), kind, linkA: A.link, linkB: B.link, NA: o.N1, NB: o.N2, carrier: null, axisA: A.axis, axisB: B.axis, module: o.module, pa: o.pa, face: o.face });
    } else {
      const C = mm(geo.C), r1 = mm(geo.g1.d / 2), r2 = mm(geo.g2.d / 2);
      A = mkGear('Gear', at[0], at[1], r1, '#d9534f');
      B = mkGear('Gear', at[0] + C * Math.cos(a), at[1] + C * Math.sin(a), r2, '#3d7bd9');
      m.gears.push({ id: nid('g'), name: nextName('Gear pair', m.gears), kind, linkA: A.link, linkB: B.link, NA: o.N1, NB: o.N2, carrier: null, axisA: A.axis, axisB: B.axis, module: o.module, pa: o.pa, face: o.face });
    }
    if (o.drive) {
      const d = o.type === 'mesh' ? B : A;
      if (!m.motors.some((q) => q.link === d.link)) m.motors.push({ id: nid('m'), name: nextName('Motor', m.motors), kind: 'rotary', a: d.axis, b: d.ref || m.links.find((l) => l.id === d.link).points[1], link: d.link, law: { type: 'speed', rate: (o.rpm * 2 * Math.PI) / 60 }, mode: 'motion', torque: { type: 'dc', stall: 1, noLoad: 30 } });
    }
  });
  select({ type: 'gear', id: S.model.gears[S.model.gears.length - 1].id });
  setTool('select');
  fitView(true);
  toast(`Gear pair ${GW.type === 'mesh' ? GW.N1 + ':' + GW.N2 : GW.N1 + ':' + GW.N2} created · module ${GW.module} mm`);
}

// ---------------------------------------------------------------- video export: Neo-Brutalist drawing on a transparent background
const VX = { res: '1280x720', fps: 30, cycles: 1, traces: true, vectors: false, labels: true, fmt: 'webm' };
function videoScene(o) {
  const frames = S.sim.frames, sys = S.sim.sys, T = frames[frames.length - 1].t;
  const count = Math.max(2, Math.round(T * o.cycles * o.fps));
  const at = (i) => { const tt = ((i / o.fps) % T + T) % T; let lo = 0, hi = frames.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (frames[mid].t <= tt) lo = mid; else hi = mid; } return tt - frames[lo].t < frames[hi].t - tt ? lo : hi; };
  const traces = o.traces ? (S.model.view.traces || []).map((id) => { const k = sys.idx.get(id); return k === undefined ? null : { pts: frames.map((q) => [q.P[2 * k], q.P[2 * k + 1]]) }; }).filter(Boolean) : [];
  const bs = frames.filter((_, q) => q % Math.max(1, Math.floor(frames.length / 40)) === 0).map((q) => sceneBounds(S.model, (id) => { const k = sys.idx.get(id); return k === undefined ? null : [q.P[2 * k], q.P[2 * k + 1]]; }, traces));
  const b = [Math.min(...bs.map((q) => q[0])), Math.min(...bs.map((q) => q[1])), Math.max(...bs.map((q) => q[2])), Math.max(...bs.map((q) => q[3]))];
  const [W, H] = o.res.split('x').map(Number);
  const cam = fitCam(b, W, H, 0.1), k = Math.max(0.8, H / 520);
  let vs = null;
  if (o.vectors) { vs = 1e-12; for (const q of frames) for (const id of S.model.view.vectors || []) { const kk = sys.idx.get(id); if (kk !== undefined) vs = Math.max(vs, Math.hypot(q.V[2 * kk], q.V[2 * kk + 1])); } }
  const L = Math.max(b[2] - b[0], b[3] - b[1]) * 0.22 * 1000;
  const draw = (i, g) => {
    const fr = frames[at(i)], P = fr.P;
    const pos = (id) => { const kk = sys.idx.get(id); return kk === undefined ? null : [P[2 * kk], P[2 * kk + 1]]; };
    const vectors = [];
    if (o.vectors) for (const id of S.model.view.vectors || []) { const kk = sys.idx.get(id); if (kk === undefined) continue; const vx = fr.V[2 * kk], vy = fr.V[2 * kk + 1]; vectors.push({ x: P[2 * kk], y: P[2 * kk + 1], dx: vx, dy: vy, len: (Math.hypot(vx, vy) / vs) * L, color: 'vel' }); }
    // the clip follows the app's current theme (Warm Ivory by default)
    const th = THEMES[themeId()], brutal = th.id === 'brutal';
    drawScene(g, { model: S.model, pos, traces, vectors }, cam, th, { grid: false, W, H, k });
    if (o.labels) {
      g.font = brutal ? `700 ${Math.round(13 * k)}px "IBM Plex Mono", monospace` : `italic 600 ${Math.round(14 * k)}px "Source Serif 4", Georgia, serif`; g.textBaseline = 'middle';
      for (const p of S.model.points) {
        if (!S.model.links.some((l) => l.points.includes(p.id)) && !p.fixed) continue;
        const q = pos(p.id); if (!q) continue;
        const x = cam.X(q[0]) + 14 * k, y = cam.Y(q[1]) - 16 * k, tw = g.measureText(p.name).width + 10 * k, lh = 20 * k;
        if (brutal) { g.fillStyle = '#111'; g.fillRect(x + 2.5 * k, y - lh / 2 + 2.5 * k, tw, lh); }
        g.fillStyle = brutal ? '#FFFDF5' : 'rgba(251,248,241,0.94)'; g.fillRect(x, y - lh / 2, tw, lh);
        g.strokeStyle = brutal ? '#111' : '#D6CBB7'; g.lineWidth = (brutal ? 1.6 : 1) * k; g.strokeRect(x, y - lh / 2, tw, lh);
        g.fillStyle = th.ink; g.fillText(p.name, x + 5 * k, y + 0.5);
      }
    }
  };
  return { W, H, count, draw, T };
}
async function openVideoExport() {
  if (!S.model.links.length) { toast('Draw a mechanism first'); return; }
  if (S.ws === 'design') setWorkspace('motion');
  ensureSim();
  if (!(S.sim.valid && S.sim.frames.length > 2)) { toast(S.sim.status.message || 'Add a motor and run the motion first'); return; }
  stopPlay();
  const o = VX;
  const okWebm = await alphaWebMSupported();
  if (!okWebm) o.fmt = 'zip';
  const body = el('div', { class: 'vx' });
  const pv = el('canvas', { class: 'vx-cv', 'aria-label': 'Video preview' });
  const form = el('div', { class: 'vx-form' });
  const info = el('p', { class: 'note' });
  const bar = el('div', { class: 'vx-prog', hidden: true }, el('i'));
  body.append(el('div', { class: 'vx-prev' }, pv, el('div', { class: 'vx-tag' }, `${THEMES[themeId()].label} · transparent background`)), el('div', {}, form, info, bar));
  const opt = (id, label, val, opts) => `<div class="fld"><label for="${id}">${label}</label><select id="${id}">${opts.map(([v, t, dis]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''} ${dis ? 'disabled' : ''}>${t}</option>`).join('')}</select></div>`;
  form.innerHTML = opt('vxRes', 'Resolution', o.res, [['1280x720', '1280 × 720 (HD)'], ['1920x1080', '1920 × 1080 (Full HD)'], ['1080x1080', '1080 × 1080 (square)'], ['1080x1920', '1080 × 1920 (vertical)']])
    + opt('vxFps', 'Frame rate', o.fps, [[24, '24 fps'], [30, '30 fps'], [60, '60 fps']])
    + opt('vxCyc', 'Length', o.cycles, [[1, '1 cycle'], [2, '2 cycles'], [3, '3 cycles'], [5, '5 cycles']])
    + opt('vxFmt', 'Format', o.fmt, [['webm', okWebm ? 'WebM video, VP9 with alpha' : 'WebM with alpha (not supported in this browser)', !okWebm], ['zip', 'PNG sequence (.zip, alpha in every frame)']])
    + `<div class="fld"><label for="vxTr">Paths</label><input type="checkbox" id="vxTr" ${o.traces ? 'checked' : ''}></div><div class="fld"><label for="vxLb">Point labels</label><input type="checkbox" id="vxLb" ${o.labels ? 'checked' : ''}></div><div class="fld"><label for="vxVe">Velocity arrows</label><input type="checkbox" id="vxVe" ${o.vectors ? 'checked' : ''}></div>`;
  const read = () => { o.res = form.querySelector('#vxRes').value; o.fps = +form.querySelector('#vxFps').value; o.cycles = +form.querySelector('#vxCyc').value; o.fmt = form.querySelector('#vxFmt').value; o.traces = form.querySelector('#vxTr').checked; o.labels = form.querySelector('#vxLb').checked; o.vectors = form.querySelector('#vxVe').checked; };
  let sc = null, raf = 0, t0 = performance.now();
  const refresh = () => { read(); sc = videoScene(o); info.textContent = `${sc.count} frames · ${fmt(sc.count / o.fps, 3)} s · ${sc.W} × ${sc.H}. Transparent pixels stay transparent, so the clip drops straight onto slides or another video. ${o.fmt === 'webm' ? 'WebM with alpha plays in Chrome, Edge and Firefox, and imports into Premiere, DaVinci Resolve and After Effects.' : 'Import the PNG sequence as one clip in any video editor.'}`; };
  const loop = () => {
    const W = pv.clientWidth, H = pv.clientHeight;
    if (W && H && sc) {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      if (pv.width !== Math.round(W * dpr)) { pv.width = Math.round(W * dpr); pv.height = Math.round(H * dpr); }
      const g = pv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pv.width, pv.height);
      const s2 = Math.min(pv.width / sc.W, pv.height / sc.H);
      g.translate((pv.width - sc.W * s2) / 2, (pv.height - sc.H * s2) / 2); g.scale(s2, s2);
      const i = Math.floor(((performance.now() - t0) / 1000) * o.fps) % sc.count;
      sc.draw(i, g);
      g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = 'rgba(17,17,17,.5)'; g.setLineDash([5, 4]); g.strokeRect((pv.width - sc.W * s2) / 2 + 0.5, (pv.height - sc.H * s2) / 2 + 0.5, sc.W * s2 - 1, sc.H * s2 - 1); g.setLineDash([]);
    }
    raf = requestAnimationFrame(loop);
  };
  form.addEventListener('change', refresh);
  refresh();
  let ctl = null;
  const go = btn('Export', async () => {
    refresh();
    go.disabled = true; bar.hidden = false; ctl = new AbortController();
    const prog = (f) => { bar.firstChild.style.width = `${Math.round(f * 100)}%`; };
    const base = (S.model.name || 'mechanism').replace(/[^\w\- ]+/g, '').trim() || 'mechanism';
    try {
      if (o.fmt === 'webm') {
        const r = await encodeWebM({ width: sc.W, height: sc.H, fps: o.fps, count: sc.count, draw: sc.draw, progress: prog, signal: ctl.signal });
        prog(1);
        if (!r.alpha) toast('This browser encoded the video without alpha; use the PNG sequence for transparency', 6000);
        await saveFile(`${base} motion.webm`, r.blob);
      } else {
        const z = await encodePNGZip({ width: sc.W, height: sc.H, count: sc.count, draw: sc.draw, progress: prog, signal: ctl.signal, base: base.replace(/ /g, '_') });
        prog(1);
        await saveFile(`${base} motion frames.zip`, z);
      }
    } catch (e) { if (e && e.name !== 'AbortError') { console.error(e); toast('Export failed: ' + (e.message || e)); } }
    go.disabled = false; bar.hidden = true;
  }, 'p');
  const dlg = dialog('Export motion video', body, [btn('Cancel', () => { if (ctl) ctl.abort(); dlg.close(); }), go]);
  dlg.el.closest('.dlg').classList.add('vx-dlg');
  raf = requestAnimationFrame(loop);
  const obs = new MutationObserver(() => { if (!document.body.contains(pv)) { cancelAnimationFrame(raf); if (ctl) ctl.abort(); obs.disconnect(); } });
  obs.observe(document.body, { childList: true, subtree: true });
}

// ---------------------------------------------------------------- engineering report
function reportTopic() { let fb = null; try { fb = detectFourBar(S.model, S.sys); } catch {} return topicOf(S.model, { fb }); }
function mobilityCounts(m = S.model, sys = S.sys) {
  const n = sys.links.length + 1;
  let j1 = 0;
  m.points.forEach((p, k) => { const cnt = sys.links.filter((l) => l.ks.includes(k)).length + (p.fixed ? 1 : 0); if (cnt > 1) j1 += cnt - 1; });
  // a slider here holds a point on a line (pin in slot): a half joint, like a gear mesh
  const j2 = (m.sliders || []).length + (m.gears || []).length;
  return { n, j1, j2, kutz: 3 * (n - 1) - 2 * j1 - j2 };
}
function cycleRatio(vals, t) {
  // times between the max and min of a periodic signal: slow / fast
  if (!vals || vals.length < 5) return null;
  const iMax = vals.indexOf(Math.max(...vals)), iMin = vals.indexOf(Math.min(...vals));
  const T = t[t.length - 1] - t[0], t1 = Math.abs(t[iMax] - t[iMin]), t2 = T - t1;
  if (!(t1 > 0 && t2 > 0)) return null;
  return Math.max(t1, t2) / Math.min(t1, t2);
}
function reportNumbers(topic) {
  const m = S.model, sys = S.sim.sys || S.sys, fr = S.sim.frames.length > 1 ? S.sim.frames : [];
  const mc = mobilityCounts(m, S.sys);
  const c = { ...mc, dof: S.dof.mechDOF, drives: m.motors.length };
  const fb = detectFourBar(m, S.sys);
  if (fb) {
    c.fb = { a: fb.a * MM, b: fb.b * MM, c: fb.c * MM, d: fb.d * MM };
    c.gr = E.grashof([c.fb.a, c.fb.b, c.fb.c, c.fb.d]);
    const gr = E.grashof([fb.a, fb.b, fb.c, fb.d]);
    c.fbClass = gr.type === 'Grashof' ? (Math.abs(gr.S - fb.d) < 1e-9 ? 'double-crank (drag link)' : Math.abs(gr.S - fb.b) < 1e-9 ? 'double-rocker' : 'crank-rocker') : gr.type === 'change-point' ? 'change-point linkage' : 'triple-rocker';
    if (fr.length > 2) {
      const mus = fr.map((q) => { const u = [q.P[2 * fb.kA] - q.P[2 * fb.kB], q.P[2 * fb.kA + 1] - q.P[2 * fb.kB + 1]], v = [q.P[2 * fb.kO4] - q.P[2 * fb.kB], q.P[2 * fb.kO4 + 1] - q.P[2 * fb.kB + 1]]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))))) / deg; });
      c.mu = { min: Math.min(...mus), max: Math.max(...mus) };
      if (c.fbClass === 'crank-rocker') {
        const ang = fr.map((q) => Math.atan2(q.P[2 * fb.kB + 1] - q.P[2 * fb.kO4 + 1], q.P[2 * fb.kB] - q.P[2 * fb.kO4]) / deg);
        for (let i = 1; i < ang.length; i++) { while (ang[i] - ang[i - 1] > 180) ang[i] -= 360; while (ang[i] - ang[i - 1] < -180) ang[i] += 360; }
        c.Q = cycleRatio(ang, fr.map((q) => q.t)); c.swing = Math.max(...ang) - Math.min(...ang);
      }
    }
  }
  const sl = m.sliders[0];
  if (sl && fr.length > 2) {
    const ka = sys.idx.get(sl.a), kb = sys.idx.get(sl.b), kp = sys.idx.get(sl.point);
    const proj = fr.map((q) => { const ux = q.P[2 * kb] - q.P[2 * ka], uy = q.P[2 * kb + 1] - q.P[2 * ka + 1], L = Math.hypot(ux, uy) || 1; return (((q.P[2 * kp] - q.P[2 * ka]) * ux + (q.P[2 * kp + 1] - q.P[2 * ka + 1]) * uy) / L) * MM; });
    c.stroke = Math.max(...proj) - Math.min(...proj);
    if (topic.id === 'quickreturn' || topic.id === 'slidercrank') c.Q = c.Q || cycleRatio(proj, fr.map((q) => q.t));
    const mo = m.motors.find((q) => q.kind !== 'linear');
    if (topic.id === 'slidercrank' && mo && m.links.length === 2) {
      const crank = m.links.find((l) => l.id === mo.link), rod = m.links.find((l) => l.id !== mo.link);
      const len = (l) => { const a = pById(l.points[0]), b = pById(l.points[1]); return Math.hypot(b.x - a.x, b.y - a.y) * MM; };
      const O = pById(mo.a), A = pById(sl.a), B = pById(sl.b), L = Math.hypot(B.x - A.x, B.y - A.y) || 1;
      const e = (((O.x - A.x) * -(B.y - A.y) + (O.y - A.y) * (B.x - A.x)) / L) * MM;
      if (crank && rod) c.sc = { a: len(crank), b: len(rod), e: Math.abs(e) < 1e-6 ? 0 : e, stroke: c.stroke };
    }
  }
  const g0 = (m.gears || [])[0];
  if (g0) {
    const A = pById(g0.axisA), B = pById(g0.axisB);
    const Cd = A && B ? Math.hypot(B.x - A.x, B.y - A.y) * MM : 0;
    const NA = +g0.NA, NB = +g0.NB;
    const mod = g0.module || (g0.kind === 'external' && Cd ? (2 * Cd) / (NA + NB) : g0.kind === 'internal' && Cd ? (2 * Cd) / Math.max(1, NB - NA) : null);
    const phi = ((g0.pa || 20) * Math.PI) / 180;
    let mp = null;
    if (mod && g0.kind === 'external') { const r1 = (mod * NA) / 2, r2 = (mod * NB) / 2; mp = (Math.sqrt((r1 + mod) ** 2 - (r1 * Math.cos(phi)) ** 2) + Math.sqrt((r2 + mod) ** 2 - (r2 * Math.cos(phi)) ** 2) - (r1 + r2) * Math.sin(phi)) / (Math.PI * mod * Math.cos(phi)); }
    c.gear = { NA, NB, module: mod, mp };
  }
  return c;
}
function reportGraphs(topic) {
  if (!(S.sim.valid && S.sim.frames.length > 2)) return [];
  const m = S.model, sys = S.sim.sys, chs = channels(), has = (k) => chs.some((q) => q.key === k);
  const X = { label: 'Time', unit: 's', values: S.sim.frames.map((q) => q.t) };
  const mk = (title, caption, keys) => {
    const series = keys.filter(has).map((k) => { const ch = chs.find((q) => q.key === k); return { key: k, label: ch.label, unit: ch.unit, values: channelValues(k) }; }).filter((q) => q.values && q.values.some(isFinite));
    return series.length ? { title, caption, x: X, series } : null;
  };
  const out = [];
  const fb = detectFourBar(m, S.sys);
  const linkOf = (ka, kb) => sys.links.find((l) => l.ks.includes(ka) && l.ks.includes(kb));
  const tp = (m.view.traces || [])[0];
  if (S.sim.mode === 'fwd') {
    out.push(mk('Energy', 'Kinetic, potential and total energy. A flat total confirms the integration conserves energy.', ['en:ke', 'en:pe', 'en:tot']));
    out.push(mk('Link angles', 'Absolute angles of the links over the run.', m.links.slice(0, 3).map((l) => `ln:${l.id}:th`)));
    if (tp) out.push(mk('Path coordinates', `Coordinates of the traced point ${pName(tp)}.`, [`pt:${tp}:x`, `pt:${tp}:y`]));
    return out.filter(Boolean);
  }
  if (fb) {
    const rk = linkOf(fb.kO4, fb.kB), cp = linkOf(fb.kA, fb.kB);
    if (rk) out.push(mk('Output angle', `Output rocker angle θ₄ over one cycle (position solution, Eq. F).`, [`ln:${rk.id}:th`]));
    if (rk && cp) out.push(mk('Angular velocities', 'Coupler ω₃ and output ω₄ from the velocity equations.', [`ln:${cp.id}:w`, `ln:${rk.id}:w`]));
    if (rk && cp) out.push(mk('Angular accelerations', 'Coupler α₃ and output α₄.', [`ln:${cp.id}:al`, `ln:${rk.id}:al`]));
  } else if (m.sliders.length) {
    const sp = m.sliders[0].point;
    out.push(mk('Slider motion', `Position of ${pName(sp)} along x and y.`, [`pt:${sp}:x`, `pt:${sp}:y`]));
    out.push(mk('Slider velocity', `Velocity components of ${pName(sp)}.`, [`pt:${sp}:vx`, `pt:${sp}:vy`]));
    out.push(mk('Slider acceleration', `Acceleration components of ${pName(sp)}.`, [`pt:${sp}:ax`, `pt:${sp}:ay`]));
  }
  if (tp && (!fb || m.view.traces.length)) {
    out.push(mk('Traced point', `Speed and acceleration magnitude of the traced point ${pName(tp)}.`, [`pt:${tp}:v`]));
    out.push(mk('Traced point acceleration', `Acceleration magnitude of ${pName(tp)}.`, [`pt:${tp}:a`]));
  }
  if (!out.filter(Boolean).length && m.links.length) out.push(mk('Link angles', 'Absolute link angles over the cycle.', m.links.slice(0, 3).map((l) => `ln:${l.id}:th`)));
  if (m.motors.length) {
    out.push(mk('Drive effort', 'Torque (or force) each actuator must supply, from inverse dynamics (Eq. EOM).', m.motors.map((q) => `mo:${q.id}:eff`)));
    out.push(mk('Drive power', 'Instantaneous power at each actuator; negative values mean the load drives the actuator back.', m.motors.map((q) => `mo:${q.id}:pow`)));
  }
  const pins = chs.filter((q) => q.key.startsWith('pin:')).map((q) => ({ k: q.key, v: Math.max(...(channelValues(q.key) || []).filter(isFinite).map(Math.abs), 0) })).sort((a, b) => b.v - a.v).slice(0, 3).map((q) => q.k);
  if (pins.length) out.push(mk('Joint forces', 'Magnitudes of the three most heavily loaded pin forces.', pins));
  return out.filter(Boolean);
}
async function openReport() {
  const host = $('#reportView');
  host.style.top = $('#top').getBoundingClientRect().bottom + 'px';
  host.hidden = false;
  $('#app').classList.add('flowing');
  if (!S.sim.valid && S.model.motors.length) { try { runSim(); } catch {} }
  const doc = $('#rpDoc');
  const fb = detectFourBar(S.model, S.sys);
  const lesson = S.model.kind ? LEARN.find((e) => e.id === S.model.kind) : null;
  const hasMotion = S.sim.valid && S.sim.frames.length > 2;
  const fi = hasMotion ? Math.floor(S.sim.frames.length * 0.3) : 0;
  let graphsCache = null;
  const ctx = {
    model: S.model, fb, lesson, hasMotion,
    modeText: S.sim.mode === 'fwd' ? 'Forward dynamics' : 'Kinematics + inverse dynamics',
    numbers: (t) => reportNumbers(t),
    graphs: (t) => (graphsCache = graphsCache || reportGraphs(t)),
    resultsIntro: hasMotion ? `Computed over ${fmt(S.sim.frames[S.sim.frames.length - 1].t, 3)} s in ${S.sim.frames.length} steps${S.model.motors.length ? ', with the drives following their motion laws' : ''}. Graphs use the MATLAB default colour order.` : 'Run the motion to add graphs.',
    abstract: (t, c) => `This report analyses ${S.model.name || 'the mechanism'}, ${articled(t.title)} with ${S.model.links.length} moving link${S.model.links.length === 1 ? '' : 's'} and ${c.dof} degree${c.dof === 1 ? '' : 's'} of freedom. It states the governing equations of position, velocity, acceleration and force, then reports the motion and loads computed over ${hasMotion ? 'one run of the cycle' : 'the design position'} and checks the design against common rules.`,
    peakTable: () => (graphsCache || []).flatMap((g) => g.series).map((sr) => { const v = sr.values.filter(isFinite); return v.length ? { label: sr.label, unit: sr.unit, min: Math.min(...v), max: Math.max(...v), peak: Math.max(...v.map(Math.abs)) } : null; }).filter(Boolean),
    checks: (t, c) => reportChecks(t, c),
    conclusions: (t, c) => reportConclusions(t, c),
    drawFigure: (cv) => {
      const P = hasMotion ? S.sim.frames[fi].P : S.sys.P0, sys = hasMotion ? S.sim.sys : S.sys;
      const pos = (id) => { const k = sys.idx.get(id); return k === undefined ? null : [P[2 * k], P[2 * k + 1]]; };
      const traces = hasMotion ? (S.model.view.traces || []).map((id) => { const k = sys.idx.get(id); return k === undefined ? null : { pts: S.sim.frames.map((q) => [q.P[2 * k], q.P[2 * k + 1]]) }; }).filter(Boolean) : [];
      const W = 1200, H = 560, g = cv.getContext('2d');
      g.fillStyle = view.theme.paper; g.fillRect(0, 0, W, H);
      const b = sceneBounds(S.model, pos, traces), cam = fitCam(b, W, H, 0.1);
      drawScene(g, { model: S.model, pos, traces }, cam, view.theme, { grid: true, W, H, gridStep: niceGrid(Math.max(b[2] - b[0], b[3] - b[1])), k: 1.3 });
      g.font = view.theme.id === 'brutal' ? '700 22px "IBM Plex Mono", monospace' : 'italic 600 24px "Source Serif 4", Georgia, serif';
      g.fillStyle = view.theme.ink;
      for (const p of S.model.points) { const q = pos(p.id); if (!q) continue; if (!S.model.links.some((l) => l.points.includes(p.id)) && !p.fixed) continue; g.fillText(p.name, cam.X(q[0]) + 14, cam.Y(q[1]) - 12); }
    },
  };
  doc.innerHTML = '<p class="rp-note">Compiling the report…</p>';
  const r = await renderReport(doc, ctx);
  lastReport = r;
  $('#rvTitle').textContent = `${S.model.name || 'Mechanism'} · ${r.topic.title}`;
  $('#rvStats').textContent = `${r.equations} equations · ${r.figures} figures`;
  host.querySelector('.rv-scroll').scrollTop = 0;
}
function closeReport() { $('#reportView').hidden = true; if (!flow.open) $('#app').classList.remove('flowing'); view.request(); }
function reportChecks(t, c) {
  const out = [];
  out.push({ name: 'Mobility', value: `${c.dof} DOF, ${c.drives} drive${c.drives === 1 ? '' : 's'}`, rule: 'drives = DOF', ok: c.drives ? c.drives === c.dof : null });
  if (c.gr) out.push({ name: 'Grashof condition', value: `${f4(c.gr.S + c.gr.L)} ≤ ${f4(c.gr.P + c.gr.Q)} mm`, rule: 'S + L ≤ P + Q for a full-turn crank', ok: c.gr.type !== 'non-Grashof' ? true : null });
  if (c.mu) out.push({ name: 'Transmission angle', value: `${fmt(c.mu.min, 3)}° … ${fmt(c.mu.max, 3)}°`, rule: '40° ≤ μ ≤ 140°', ok: c.mu.min >= 40 && c.mu.max <= 140 });
  if (c.Q) out.push({ name: 'Time ratio', value: fmt(c.Q, 4), rule: 'slow stroke / fast stroke', ok: null });
  if (c.gear && c.gear.mp) out.push({ name: 'Gear contact ratio', value: fmt(c.gear.mp, 3), rule: 'm_p ≥ 1.2', ok: c.gear.mp >= 1.2 });
  if (S.sim.valid && S.sim.frames.length > 2) {
    const sing = S.sim.frames.filter((q) => q.cond < 0.02).length;
    out.push({ name: 'Singular positions', value: sing ? `${sing} frame${sing > 1 ? 's' : ''}` : 'none', rule: 'no dead centre in the working range', ok: sing === 0 });
    if (S.model.motors.length && S.sim.mode !== 'fwd') {
      try {
        const sm = stressSummary(appCtx());
        if (sm.length) { const w = sm.reduce((a, b) => (b.sf < a.sf ? b : a)); out.push({ name: 'Weakest link (static + fatigue)', value: `${w.name}: SF ${fmt(w.sf, 3)} (${w.mode})`, rule: 'SF ≥ 2 metal, ≥ 3 printed', ok: w.sf >= 2 }); }
      } catch (e) { console.warn(e); }
    }
  }
  return out;
}
const f4 = (v) => fmt(v, 4);
// 'a four-bar linkage', 'an epicyclic gear train', 'a Jansen eight-bar leg' (proper names keep their capital)
function articled(title) { const t = /^(Jansen|Scotch|Watt|Roberts|Chebyshev|Peaucellier|Stephenson|Whitworth)/.test(title) ? title : title[0].toLowerCase() + title.slice(1); return (/^[aeiou]/i.test(t) ? 'an ' : 'a ') + t; }
function reportConclusions(t, c) {
  const L = [];
  if (c.fbClass) L.push(`The linkage is a ${c.fbClass}${c.gr ? ` (${c.gr.type})` : ''}.`);
  if (c.mu) L.push(`The transmission angle stays between ${fmt(c.mu.min, 3)}° and ${fmt(c.mu.max, 3)}°${c.mu.min < 40 || c.mu.max > 140 ? '; force transmission is poor near the extreme, so consider lengthening the coupler or moving the output pivot' : ', inside the recommended band'}.`);
  if (c.Q) L.push(`Time ratio Q = ${fmt(c.Q, 4)}: the slow stroke takes ${fmt(((c.Q / (1 + c.Q)) * 100), 3)}% of the cycle.`);
  if (c.stroke) L.push(`The slider travels ${fmt(c.stroke, 4)} mm per cycle.`);
  if (S.sim.valid && S.model.motors.length && S.sim.mode !== 'fwd') {
    const mo = S.model.motors[0], v = channelValues(`mo:${mo.id}:eff`), p = channelValues(`mo:${mo.id}:pow`);
    if (v) L.push(`${mo.name} must supply up to ${fmt(Math.max(...v.map(Math.abs)), 3)} ${mo.kind === 'linear' ? 'N' : 'N·m'} and ${fmt(Math.max(...(p || [0]).map(Math.abs)), 3)} W peak; size the actuator with a margin of at least 1.5.`);
  }
  if (c.gear && c.gear.mp) L.push(`The first gear mesh has a contact ratio of ${fmt(c.gear.mp, 3)}${c.gear.mp < 1.2 ? ', which is low: use more teeth or a smaller module' : ''}.`);
  if (!L.length) L.push('Run the motion to add quantitative conclusions.');
  return L;
}
$('#rvBack').addEventListener('click', closeReport);
$('#rvFlow').addEventListener('click', () => { closeReport(); showFlow(); });
$('#rvPrint').addEventListener('click', exportReportHTML);
$('#rvPdf').addEventListener('click', exportReportPDF);
$('#rvTex').addEventListener('click', exportReportLatex);
let lastReport = null;
const reportBase = () => (S.model.name || 'mechanism').replace(/[^\w\- ]+/g, '').trim() || 'mechanism';
// PDF: the desktop app writes an A4 PDF directly; a browser opens its print dialog (choose "Save as PDF");
// inside Claude, where printing is blocked, the print-ready HTML is saved instead.
async function exportReportPDF() {
  const desk = window.mlabDesktop;
  if (desk && desk.savePDF) {
    try { const where = await desk.savePDF(`${reportBase()} report.pdf`); if (where) toast(`Saved ${where.split(/[\\/]/).pop()}`); }
    catch (e) { console.warn(e); toast('Could not write the PDF'); }
    return;
  }
  if (STANDALONE) { window.print(); return; }
  toast('Printing is blocked here: saving the HTML report — open it and print to PDF');
  exportReportHTML();
}
// LaTeX: report.tex with every equation as editable LaTeX, plus the figures as PNG, in one .zip (Overleaf-ready)
async function exportReportLatex() {
  if (!lastReport) return;
  const live = [...$('#rpDoc').querySelectorAll('canvas.rp-draw, .rp-plot canvas')];
  const pngs = await Promise.all(live.map((cv) => new Promise((res) => cv.toBlob((b) => b ? b.arrayBuffer().then((a) => res(new Uint8Array(a))) : res(null), 'image/png'))));
  const caps = lastReport.data.figCaptions;
  const figs = pngs.map((d, i) => d && { file: `figures/fig${i + 1}.png`, caption: caps[i] || '', data: d }).filter(Boolean);
  const tex = buildLatex(lastReport.data, figs);
  const files = [{ name: 'report.tex', data: tex }, ...figs.map((f) => ({ name: f.file, data: f.data })), { name: 'README.txt', data: LATEX_README(lastReport.data.title) }];
  const zip = makeZip(files);
  await saveFile(latexBundleName(lastReport.data.title), new Blob([zip], { type: 'application/zip' }));
}
// A self-contained, print-ready copy of the report (figures as images, equations as HTML + KaTeX styles).
function exportReportHTML() {
  const doc = $('#rpDoc').cloneNode(true);
  const live = $('#rpDoc').querySelectorAll('canvas');
  doc.querySelectorAll('canvas').forEach((c, i) => { const img = document.createElement('img'); img.src = live[i].toDataURL('image/png'); img.alt = ''; img.style.width = '100%'; img.style.display = 'block'; if (c.classList.contains('rp-draw')) img.className = 'rp-draw'; c.replaceWith(img); });
  doc.querySelectorAll('.rp-plot').forEach((b) => { b.style.height = 'auto'; });
  const css = [...document.querySelectorAll('style')].map((q) => q.textContent).join('\n');
  const title = `${S.model.name || 'Mechanism'} — engineering report`;
  const html = `<!DOCTYPE html><html lang="en" data-theme="${themeId()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;0,8..60,700;1,8..60,400;1,8..60,600&display=swap">
<style>${css}
html,body{height:auto;overflow:visible}body{background:var(--bg)}.wrap{padding:28px 16px 60px}.rp-plot img{border:0}
@media print{body{background:#fff}.wrap{padding:0}.rp{box-shadow:none!important;border:0!important;max-width:none;padding:0}}</style></head>
<body><div class="wrap">${doc.outerHTML}</div></body></html>`;
  const name = `${(S.model.name || 'mechanism').replace(/[^\w\- ]+/g, '').trim() || 'mechanism'} report.html`;
  saveFile(name, html);
}

// ---------------------------------------------------------------- project flow (Design → Motion → Dynamics → Report)
const flowEl = $('#flow');
const FIC = {
  design: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="5" cy="18" r="2.4"/><circle cx="12" cy="6" r="2.4"/><circle cx="19" cy="16" r="2.4"/><path d="M6.3 16 10.7 8.1M13.7 7.6l4 6.4"/></svg>',
  motion: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 16c3-9 8-9 10-4s5 5 6-2" stroke-dasharray="3 2.4"/><circle cx="20" cy="10" r="2"/><path d="M3 20h18"/></svg>',
  dynamics: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="12" r="5"/><path d="M9 12l3-3M14 7.5c2.5.8 4.5 3.2 4.5 6M18.5 13.5l1.5-1.8M18.5 13.5l-2-1"/></svg>',
  report: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 3h9l4 4v14H6z"/><path d="M9 16l2.5-3 2 2 3-4M9 8h4"/></svg>',
};
function flowSteps() {
  const m = S.model, d = S.dof || E.dofInfo(S.sys);
  const fixed = m.points.filter((p) => p.fixed).length;
  const driven = m.motors.length > 0 && d.mechDOF - m.motors.length <= 0 && d.mechDOF > 0;
  const free = !m.motors.length && d.mechDOF > 0 && m.gravity.on;
  const designDone = m.links.length > 0 && fixed > 0 && (driven || free);
  let designText = 'Mechanism defined';
  if (!m.links.length) designText = 'Start here: draw your first link';
  else if (!fixed) designText = 'Add a ground pivot (G)';
  else if (d.mechDOF === 0) designText = 'Locked: it cannot move yet';
  else if (!driven && !free) designText = `Add ${d.mechDOF - m.motors.length > 1 ? d.mechDOF - m.motors.length + ' drives' : 'a motor (M)'}`;
  let motionOk = false, cyc = '—', frames = '—';
  if (designDone) {
    if (!S.sim.valid) { try { runSim(free && !m.motors.length ? 'fwd' : S.simMode); } catch (e) { console.warn(e); } }
    motionOk = S.sim.valid && S.sim.frames.length > 1 && S.sim.status.ok;
    if (S.sim.frames.length) { cyc = `${fmt(S.sim.frames[S.sim.frames.length - 1].t, 3)} s`; frames = String(S.sim.frames.length); }
  }
  let peak = '—', mass = 0;
  for (const l of prepared().links) mass += l.mass?.m || 0;
  if (motionOk && m.motors.length && S.sim.mode !== 'fwd') {
    try {
      const dy = dynFrames(), mo = m.motors[0];
      const v = Math.max(...dy.map((q) => Math.abs(q.effort?.[mo.id] || 0)));
      peak = mo.kind === 'linear' ? `${fmt(v, 3)} N` : `${fmt(v, 3)} N·m`;
    } catch {}
  }
  const topic = reportTopic().title;
  return [
    { id: 'design', title: 'Design', icon: FIC.design, status: designDone ? 'done' : 'active', statusText: designText, desc: 'Sketch links, pivots and sliders; add gears and drives.', facts: [['Parts', String(m.links.length)], ['Supports', String(fixed + m.sliders.length)], ['Drives', String(m.motors.length)], ['Mobility', `${d.mechDOF} DOF`]], cta: m.links.length ? 'Open design' : 'Start drawing' },
    { id: 'motion', title: 'Motion', icon: FIC.motion, status: !designDone ? 'wait' : motionOk ? 'done' : 'active', statusText: !designDone ? 'Waiting on Design' : motionOk ? 'Cycle solved' : S.sim.status.message || 'Ready to run', desc: 'Animate the cycle: paths, velocities, accelerations, plots.', facts: [['Cycle', cyc], ['Frames', frames], ['Paths traced', String((m.view.traces || []).length)]], cta: 'Open motion' },
    { id: 'dynamics', title: 'Dynamics', icon: FIC.dynamics, status: !motionOk ? 'wait' : 'done', statusText: !motionOk ? 'Waiting on Motion' : 'Forces solved', desc: 'Drive torque, joint forces, energy and free motion.', facts: [['Moving mass', `${fmt(mass * 1000, 3)} g`], ['Peak drive', peak], ['Gravity', m.gravity.on ? `${m.gravity.g} m/s²` : 'off']], cta: 'Open dynamics' },
    { id: 'report', title: 'Engineering report', icon: FIC.report, status: !motionOk ? 'wait' : 'active', statusText: !motionOk ? 'Waiting on Motion' : 'Ready to compile', desc: 'Theory, governing equations, graphs and design checks.', facts: [['Theory', topic], ['Graphs', motionOk ? 'from this run' : '—']], cta: 'Open report' },
  ];
}
const flow = createFlow(flowEl, {
  steps: flowSteps,
  project: () => ({ name: S.model.name || 'Untitled mechanism', sub: reportTopic().title }),
  open: (id) => { hideFlow(); if (id === 'report') openReport(); else setWorkspace(id); if (id === 'design' && !S.model.links.length) setTool('link'); },
  action: (a) => { if (a === 'close') hideFlow(); else if (a === 'library') openExamples(); else if (a === 'learn') openLibrary(); },
});
function showFlow() {
  flowEl.style.top = $('#top').getBoundingClientRect().bottom + 'px';
  stopPlay();
  $('#app').classList.add('flowing');
  flow.show();
  $('#bFlow').classList.add('on');
}
function hideFlow() { flow.hide(); $('#app').classList.remove('flowing'); $('#bFlow').classList.remove('on'); view.request(); }
function refreshFlow() { if (flow.open) flow.refresh(); }
$('#bFlow').addEventListener('click', () => (flow.open ? hideFlow() : showFlow()));

// ---------------------------------------------------------------- MATLAB export
function matlabCode() {
  if (!S.sim.valid || S.sim.frames.length < 2 || !(S.plotKeys || []).length) return null;
  const chs = channels();
  const x = xValues();
  const cols = (S.plotKeys || []).map((k) => { const c = chs.find((q) => q.key === k); return c ? { label: c.label, unit: c.unit, values: channelValues(k) } : null; }).filter(Boolean);
  const num = (v) => (isFinite(v) ? (+v.toPrecision(8)).toString() : 'NaN');
  const arr = (name, vals) => {
    const rows = [];
    for (let i = 0; i < vals.length; i += 8) rows.push('    ' + vals.slice(i, i + 8).map(num).join(', '));
    return `${name} = [ ...\n${rows.join(' ...\n')} ...\n];`;
  };
  const q = (t) => `'${String(t).replace(/'/g, "''")}'`;
  const lab = (c) => `${c.label}${c.unit ? ' [' + c.unit + ']' : ''}`;
  const L = [];
  L.push(`% ${S.model.name || 'Mechanism'} — results exported from Machinery Lab`);
  L.push(`% ${new Date().toISOString().slice(0, 10)} · ${x.values.length} samples · ${S.simMode === 'fwd' ? 'forward dynamics' : 'kinematics / inverse dynamics'}`);
  L.push('clear; clc;', '');
  L.push(arr('x', x.values) + `   % ${lab(x)}`, '');
  cols.forEach((c, i) => L.push(arr(`y${i + 1}`, c.values) + `   % ${lab(c)}`, ''));
  L.push("figure('Color', 'w', 'Name', " + q(S.model.name || 'Mechanism') + ');');
  L.push('hold on; grid on; box on;');
  cols.forEach((c, i) => L.push(`plot(x, y${i + 1}, 'LineWidth', 1.5);`));
  L.push('hold off;');
  L.push(`xlabel(${q(lab(x))});`);
  const units = [...new Set(cols.map((c) => c.unit).filter(Boolean))];
  L.push(`ylabel(${q(cols.length === 1 ? lab(cols[0]) : units.length === 1 ? '[' + units[0] + ']' : 'Value')});`);
  L.push(`legend({${cols.map((c) => q(lab(c))).join(', ')}}, 'Location', 'northeast');`);
  L.push(`title(${q(S.model.name || 'Mechanism')});`);
  L.push('xlim([min(x) max(x)]);');
  return L.join('\n');
}
function openMatlab() {
  ensureSim();
  const code = matlabCode();
  if (!code) { toast('Plot a result first, then extract it as MATLAB code'); return; }
  const ta = el('textarea', { readonly: '', spellcheck: 'false', 'aria-label': 'MATLAB code', style: 'width:100%;height:min(52vh,460px);font:12px/1.45 var(--mono);padding:10px;border:1px solid var(--line);border-radius:6px;background:var(--panel2);color:var(--ink);resize:vertical;white-space:pre' });
  ta.value = code;
  const body = el('div', {}, note('Paste this into the MATLAB editor (or Octave) and run it: it rebuilds the plotted curves with the same data, labels and legend.'), ta);
  const copy = btn('Copy code', async () => {
    try { await navigator.clipboard.writeText(code); toast('MATLAB code copied'); }
    catch { ta.focus(); ta.select(); try { document.execCommand('copy'); toast('MATLAB code copied'); } catch { toast('Select the code and press Ctrl+C'); } }
  }, 'p');
  const save = btn('Save as .txt', () => saveFile(`${(S.model.name || 'mechanism').replace(/[^\w\- ]+/g, '')}_plot.txt`, code));
  dialog('Extract as MATLAB code', body, [save, copy]);
}
$('#bMatlab').addEventListener('click', openMatlab);
function openLibrary() {
  const wrap = el('div');
  wrap.append(note('Classic mechanisms from kinematics courses, each with a short lesson and things to try. Loading one replaces the current model (Undo brings it back).'));
  for (const cat of LEARN_CATS) {
    const items = LEARN.filter((e) => e.cat === cat);
    if (!items.length) continue;
    wrap.append(el('div', { class: 'libcat' }, cat));
    const grid = el('div', { class: 'lib' });
    for (const ex of items) {
      const m = ex.build();
      const c = el('button', { class: 'card' });
      c.innerHTML = `${thumbImg(ex, m)}<b>${esc(ex.title)}</b><span>${esc(ex.text)}</span>`;
      c.addEventListener('click', () => { dlg.close(); openExample(ex); });
      grid.append(c);
    }
    wrap.append(grid);
  }
  const dlg = dialog(`Learn: ${LEARN.length} classic mechanisms`, wrap);
}
function openExample(ex) {
  const m = ex.build();
  m.kind = ex.id;
  loadModel(m, ex.ws || m.startWorkspace || 'motion');
  S.lesson = ex.concept ? ex.id : null;
  if (ex.plot) { ensureSim(); S.plotKeys = ex.plot(S.model); renderChanList(); renderPlot(); }
  renderInspector();
  const anim = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (m.startWorkspace === 'dynamics') { S.frame = 0; runSim('fwd'); S.plotKeys = null; ensurePlotKeys(); openResults(true); syncRibbon(); play(anim); }
  else play(anim);
  toast(`Loaded ${ex.title}`);
}
function openHelp() {
  const keys = [['Link', 'L'], ['Plate', 'T'], ['Ground pivot', 'G'], ['Slider', 'S'], ['Point on link', 'P'], ['Motor', 'M'], ['Cylinder', 'C'], ['Spring', 'K'], ['Join points', 'J'], ['Dimension', 'D'], ['Select', 'V / Esc'], ['Delete selection', 'Del'], ['Play / pause', 'Space'], ['Step frame', '← →'], ['Fit view', 'F'], ['Run motion', 'R'], ['Undo / redo', 'Ctrl Z / Ctrl Y'], ['Save project', 'Ctrl S'], ['Workspaces', '1 2 3 4'], ['Bypass snapping', 'hold Alt']];
  const body = el('div');
  body.innerHTML = `<p class="note" style="font-size:13px">Draw a mechanism in <b>DESIGN</b>, animate it in <b>MOTION</b>, get forces and torques in <b>DYNAMICS</b>, and size and check it in <b>ANALYSIS</b>. Start from the project <b>Flow</b> (Design → Motion → Dynamics → Report). The view shows the XY plane. Spur gears come from the gear generator (E); Motion → Export video writes a transparent clip. Wheel zooms at the cursor, middle- or right-drag pans, right-click opens the quick menu. Measure (D) places CAD-style dimensions that update live as the mechanism moves.</p>
  <div class="keys">${keys.map(([a, k]) => `<div><span>${esc(a)}</span><kbd>${esc(k)}</kbd></div>`).join('')}</div>
  <div class="sec">How it computes</div><p class="note">Planar multibody solver in natural coordinates: each link, pin, slider and gear mesh is a constraint equation solved with Newton–Raphson. Velocities and accelerations come from the same Jacobian. Inverse dynamics uses Lagrange multipliers (drive torques, joint forces). Forward dynamics integrates with RK4 and projects back onto the constraints. The solver is checked against closed-form four-bar and slider-crank results, energy balance and Newton’s laws on every link. Not modelled: friction, clearances, link flexibility, gear tooth bearing loads.</p>
  <p class="note">Equations typeset with KaTeX (MIT licence). Material values are typical: check your supplier’s datasheet before final design.</p>`;
  dialog('Machinery Lab — help', body);
}

// ---------------------------------------------------------------- files: storage, downloads, import
let dlPromise = null;
const downloads = () => (dlPromise = dlPromise || claudeUse('downloads'));
async function saveFile(name, data) {
  const dl = await downloads();
  if (dl) {
    try { await dl.save({ filename: name, data }); toast(`Saved ${name}`); return; }
    catch (e) { if (e && e.code === 'declined') return; if (e && e.code === 'rate_limited') { toast('A save is already waiting for confirmation'); return; } }
  }
  // running outside Claude (desktop app, GitHub Pages, local server): a normal browser download
  if (STANDALONE || !window.claude) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(`Saved ${name}`);
    return;
  }
  // fallback: show the content so it can be copied or saved by hand
  const body = el('div');
  if (typeof data === 'string') {
    const ta = el('textarea', { style: 'width:100%;height:46vh;font:12px var(--mono);padding:8px;border:1px solid var(--line);border-radius:6px;background:var(--panel2)', readonly: true });
    ta.value = data;
    body.append(note(`This view can’t save files. Copy the contents of ${name} below.`), ta);
    dialog(`Export ${name}`, body, [btn('Copy', () => copyText(data), 'p')]);
  } else {
    const url = URL.createObjectURL(data);
    body.append(note('This view can’t save files. Right-click the image to save it.'), el('img', { src: url, style: 'max-width:100%;border-radius:6px;border:1px solid var(--line)', alt: name }));
    dialog(`Export ${name}`, body);
  }
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('Copied to the clipboard'); } catch { toast('Copy was blocked: select the text and copy it'); }
}
function importFile() {
  const inp = el('input', { type: 'file', accept: '.json,application/json' });
  inp.addEventListener('change', async () => {
    const f = inp.files[0];
    if (!f) return;
    try {
      const m = JSON.parse(await f.text());
      if (!Array.isArray(m.points) || !Array.isArray(m.links)) throw new Error('not a Machinery Lab model');
      loadModel(m, 'design');
      toast(`Opened ${f.name}`);
    } catch (e) { toast(`Could not open the file: ${e.message}`, 4000); }
  });
  inp.click();
}
const Store = {
  db: null, uid: null, ready: null,
  init() {
    this.ready = (async () => {
      try {
        const [db, user] = await Promise.all([claudeUse('db'), claudeUse('user')]);
        if (db && user) { this.uid = await user.id(); this.db = db; }
      } catch { this.db = null; }
    })();
  },
  col() { return this.db.collection('data/users/' + this.uid + '/projects'); },
  local() { try { return JSON.parse(LS.get('mechstudio.v1.projects') || '[]'); } catch { return []; } },
  async list() {
    await Promise.race([this.ready, new Promise((r) => setTimeout(r, 4000))]);
    if (this.db) {
      try {
        const snap = await Promise.race([this.col().get(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
        return { where: 'your account', items: snap.docs.map((d) => ({ id: d.id || d.data().id, ...d.data() })) };
      } catch { /* fall back */ }
    }
    return { where: 'this browser', items: this.local() };
  },
  async save(item) {
    if (this.db) { try { await this.col().doc(item.id).set(item); return 'your account'; } catch { /* fall back */ } }
    const all = this.local().filter((p) => p.id !== item.id);
    all.unshift(item);
    LS.set('mechstudio.v1.projects', JSON.stringify(all.slice(0, 60)));
    return 'this browser';
  },
  async remove(id) {
    if (this.db) { try { await this.col().doc(id).delete(); return; } catch { /* fall back */ } }
    LS.set('mechstudio.v1.projects', JSON.stringify(this.local().filter((p) => p.id !== id)));
  },
};
async function saveProject(asNew = false) {
  if (asNew || !S.model.projectId) S.model.projectId = 'pr' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const item = { id: S.model.projectId, name: S.model.name || 'Untitled mechanism', updated: Date.now(), json: JSON.stringify(S.model) };
  const where = await Store.save(item);
  LS.set('machinerylab2.autosave', JSON.stringify({ model: S.model, ws: S.ws }));
  toast(`Saved “${item.name}” to ${where}`);
}
async function openProjects() {
  const body = el('div', {}, note('Loading…'));
  const dlg = dialog('Projects', body);
  const { where, items } = await Store.list();
  body.innerHTML = '';
  body.append(note(`Saved in ${where}.`));
  if (!items.length) body.append(note('No saved projects yet. Use File → Save (Ctrl+S).'));
  const tbl = el('table', { class: 'tbl' });
  tbl.innerHTML = '<thead><tr><th>Name</th><th>Saved</th><th></th></tr></thead>';
  const tb = el('tbody');
  for (const it of items.sort((a, b) => b.updated - a.updated)) {
    const tr = el('tr');
    const when = new Date(it.updated);
    tr.append(el('td', {}, it.name), el('td', {}, `${when.toLocaleDateString()} ${when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`));
    const td = el('td', { style: 'text-align:right;white-space:nowrap' });
    td.append(btn('Open', () => { try { const m = JSON.parse(it.json); dlg.close(); loadModel(m, 'design'); toast(`Opened ${it.name}`); } catch { toast('That project could not be read'); } }, 'p'), document.createTextNode(' '), btn('Delete', async () => { await Store.remove(it.id); tr.remove(); toast('Project deleted'); }, 'd'));
    tr.append(td);
    tb.append(tr);
  }
  tbl.append(tb);
  if (items.length) body.append(tbl);
}
function fileMenu(x, y) {
  popMenu(x, y, [
    ['New mechanism', () => { loadModel(NEW_MODEL(), 'design'); setTool('link'); }],
    ['Learn…', openLibrary],
    ['Library of examples…', openExamples],
    ['Welcome screen…', () => openWelcome(true)],
    '-',
    ['Open project…', openProjects],
    ['Save', () => saveProject(false), 'Ctrl S'],
    ['Save as copy', () => saveProject(true)],
    '-',
    ['Import model (.json)…', importFile],
    ['Export model (.json)', () => saveFile(`${S.model.name || 'mechanism'}.json`, JSON.stringify(S.model, null, 1))],
    ['Export results (.csv)', () => exportCsv(true)],
    ['Export image (.png)', exportPng],
    ['Engineering report', () => { setWorkspace('analysis'); openPanel('app:report'); }],
    ...(installState === 'available' ? ['-', ['Install as desktop app', installApp]] : []),
  ]);
}
function exportPng() {
  const url = view.snapshot();
  fetch(url).then((r) => r.blob()).then((b) => saveFile(`${S.model.name || 'mechanism'}.png`, b));
}
let installState = null, desktopApi = null;
async function initDesktop() {
  try {
    desktopApi = await claudeUse('desktop');
    if (desktopApi && desktopApi.install) { installState = await desktopApi.install.state(); $('#bInstall').hidden = installState !== 'available'; }
  } catch { /* not available */ }
}
async function installApp() { try { await desktopApi.install.request(); } catch { toast('Install was not completed'); } }

// ---------------------------------------------------------------- load / boot
function loadModel(m, ws = 'design') {
  if (S.model) pushUndo();
  if (flow.open) hideFlow();
  if (!$('#reportView').hidden) closeReport();
  S.model = normalize(clone(m));
  S.sel = null; S.panel = null; S.frame = 0; S.plotKeys = null; S.startPose = null; S.simMode = 'kin'; S.lesson = null;
  modelChanged();
  setWorkspace(ws);
  fitView(false);
  requestAnimationFrame(() => requestAnimationFrame(() => fitView(false)));
}
function fitView(animate = true) {
  const b = view.contentBounds() || bounds();
  const pb = bounds();
  // ignore huge decorations (e.g. long rails) beyond 3× the joint layout
  const cx = (pb[0] + pb[2]) / 2, cy = (pb[1] + pb[3]) / 2, R = 1.6 * Math.max(pb[2] - pb[0], pb[3] - pb[1], 0.02);
  view.fit([Math.max(b[0], cx - R), Math.max(b[1], cy - R), Math.min(b[2], cx + R), Math.min(b[3], cy + R)], animate);
}
// Refit when part of the mechanism (or its paths) is outside the viewport.
function ensureVisible() {
  const b = view.contentBounds();
  if (!b) return;
  const W = vpEl.clientWidth, H = vpEl.clientHeight;
  const corners = [[b[0], b[1]], [b[2], b[3]], [b[0], b[3]], [b[2], b[1]]].map(([x, y]) => view.worldToScreen(x, y));
  if (corners.some(([x, y]) => x < 0 || y < 0 || x > W || y > H)) fitView(true);
}
function themeDark() { return false; }
function themeId() { return document.documentElement.dataset.theme === 'brutal' ? 'brutal' : 'ivory'; }
function applyTheme() { view.setThemeId(themeId()); $('#themeName').textContent = THEMES[themeId()].label; gridSize = 0; rebuildView(); showPose(); renderPlot(); renderDims(); thumbCache.clear(); if (typeof refreshFlow === 'function') refreshFlow(); }
const THEME_KEY = 'machinerylab2.theme';
function setTheme(t) {
  if (t === 'ivory' || t === 'brutal') { document.documentElement.dataset.theme = t; LS.set(THEME_KEY, t); }
}
{ const t = LS.get(THEME_KEY); document.documentElement.dataset.theme = t === 'brutal' ? 'brutal' : 'ivory'; }
view.setThemeId(themeId());
$('#themeName').textContent = THEMES[themeId()].label;
$('#bTheme').addEventListener('click', () => setTheme(themeId() === 'ivory' ? 'brutal' : 'ivory'));
new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

// top bar & nav
$('#bFile').addEventListener('click', (e) => { const r = e.currentTarget.getBoundingClientRect(); fileMenu(r.left, r.bottom + 4); });
$('#bSave').addEventListener('click', () => saveProject(false));
$('#bUndo').addEventListener('click', undo);
$('#bRedo').addEventListener('click', redo);
$('#bHelp').addEventListener('click', openHelp);
$('#bLearn').addEventListener('click', openLibrary);
$('#bBrw').addEventListener('click', () => { $('#brw').classList.toggle('show'); $('#ins').classList.remove('show'); });
$('#bIns').addEventListener('click', () => { $('#ins').classList.toggle('show'); $('#brw').classList.remove('show'); });
$('#bInstall').addEventListener('click', installApp);
$('#docName').addEventListener('change', (e) => commit((m) => (m.name = e.target.value.trim() || 'Untitled mechanism')));
$('#bInsClose').addEventListener('click', () => { if (innerWidth <= 980) $('#ins').classList.remove('show'); else setPanels($('#app').classList.contains('brw-c'), true); });
$('#nFit').addEventListener('click', () => fitView());
$('#nPan').addEventListener('click', () => {
  S.nav = S.nav === 'pan' ? null : 'pan';
  view.controls.mouseButtons.LEFT = S.nav === 'pan' ? 2 : -1;
  $('#nPan').classList.toggle('on', S.nav === 'pan');
  vpEl.style.cursor = S.nav ? 'grab' : '';
});
$('#nGrid').addEventListener('click', () => { S.display.grid = !S.display.grid; view.setGridVisible(S.display.grid); $('#nGrid').classList.toggle('on', S.display.grid); });
$('#nSnap').addEventListener('click', () => { S.display.snap = !S.display.snap; $('#nSnap').classList.toggle('on', S.display.snap); toast(`Grid snap ${S.display.snap ? 'on' : 'off'}`); });
$('#nLabels').addEventListener('click', () => { S.display.labels = !S.display.labels; $('#nLabels').classList.toggle('on', S.display.labels); view.request(); });
$('#nShot').addEventListener('click', exportPng);
['nGrid', 'nSnap', 'nLabels'].forEach((id) => $('#' + id).classList.add('on'));
// collapsible side panels (remembered)
const PANEL_KEY = 'machinerylab2.panels';
function setPanels(brw, ins) {
  $('#app').classList.toggle('brw-c', brw); $('#app').classList.toggle('ins-c', ins);
  LS.set(PANEL_KEY, JSON.stringify({ brw, ins }));
  setTimeout(() => view.request(), 30);
}
{ try { const pz = JSON.parse(LS.get(PANEL_KEY) || '{}'); setPanels(!!pz.brw, !!pz.ins); } catch {} }
$('#bBrwCol').addEventListener('click', () => setPanels(true, $('#app').classList.contains('ins-c')));
$('#bBrwExp').addEventListener('click', () => setPanels(false, $('#app').classList.contains('ins-c')));
$('#bInsExp').addEventListener('click', () => setPanels($('#app').classList.contains('brw-c'), false));

// keyboard
const KEYS = { l: 'link', t: 'plate', g: 'ground', s: 'slider', p: 'cpoint', m: 'motor', c: 'linear', k: 'spring', j: 'merge', d: 'measure', v: 'select' };
document.addEventListener('keydown', (e) => {
  const tag = (e.target.tagName || '').toLowerCase();
  // Ctrl+S saves the project from anywhere, even while typing in a field (instead of the browser's "Save page" dialog).
  // Blur first so a pending edit (e.g. the project name) is committed before saving.
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's' && !document.querySelector('.dlg-back')) {
    e.preventDefault();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') e.target.blur();
    saveProject(false);
    return;
  }
  if (tag === 'input' || tag === 'select' || tag === 'textarea' || document.querySelector('.dlg-back')) return;
  if (flow.open) { if (e.key === 'Escape') hideFlow(); return; }
  if (!$('#reportView').hidden) { if (e.key === 'Escape') closeReport(); return; }
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { closePops(); $('#mm').innerHTML = ''; if (S.tool !== 'select' && (S.toolState.a || S.toolState.pts || S.toolState.p || S.toolState.link)) { setTool(S.tool); } else if (S.tool !== 'select') setTool('select'); else select(null); return; }
  if (e.key === 'Enter' && S.tool === 'plate') { finishPlate(); return; }
  if (S.tool === 'measure' && S.toolState.b && ['h', 'v', 'a'].includes(k)) { S.toolState.type = { h: 'horizontal', v: 'vertical', a: 'aligned' }[k]; if (S.toolState.preview) S.toolState.preview.type = S.toolState.type; toast(`${S.toolState.type[0].toUpperCase() + S.toolState.type.slice(1)} dimension`); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { if (S.sel) { e.preventDefault(); deleteEntity(S.sel); } return; }
  if (e.key === ' ') { e.preventDefault(); play(); return; }
  if (e.key === 'ArrowLeft') { stopPlay(); setFrame(S.frame - 1); return; }
  if (e.key === 'ArrowRight') { stopPlay(); setFrame(S.frame + 1); return; }
  if (e.key === 'Home') { stopPlay(); setFrame(0); return; }
  if (k === 'f') { fitView(); return; }
  if (k === 'e') { openGearWizard(); return; }
  if (k === 'r') { ribbonAction('cmd', 'run'); return; }
  if (k === '?') { openHelp(); return; }
  if (['1', '2', '3', '4'].includes(k)) { setWorkspace(['design', 'motion', 'dynamics', 'analysis'][+k - 1]); return; }
  if (KEYS[k]) {
    const t = KEYS[k];
    if (S.ws !== 'design' && !['motor', 'linear', 'spring', 'select', 'measure'].includes(t)) setWorkspace('design');
    setTool(t);
  }
});
addEventListener('resize', () => { if (innerWidth > 980) { $('#brw').classList.remove('show'); $('#ins').classList.remove('show'); } });

// scripting API for power users (browser console): build, run and query mechanisms in code
window.mechStudio = Object.freeze({
  get model() { return clone(S.model); },
  load(m, ws = 'motion') { loadModel(m, ws); },
  run(mode = 'kin') { runSim(mode); return { ok: S.sim.status.ok, message: S.sim.status.message, frames: S.sim.frames.length }; },
  channels() { ensureSim(); return channels().map((c) => ({ key: c.key, label: c.label, unit: c.unit })); },
  values(key) { ensureSim(); return channelValues(key); },
  dof() { return { ...S.dof }; },
  workspace(ws) { setWorkspace(ws); },
  toScreen(x, y) { return view.worldToScreen(x, y); },
  zoomTo(x0, y0, x1, y1) { view.fit([x0, y0, x1, y1], false); },
  welcome() { openWelcome(true); },
  openApp(id) { if (S.ws !== 'analysis') setWorkspace('analysis'); openPanel('app:' + id); },
  report() { openReport(); },
  flow() { showFlow(); },
  theme(t) { setTheme(t); },
  matlab: () => matlabCode(),
  example(id) { const ex = LEARN.find((e) => e.id === id); if (ex) openExample(ex); },
  learn: LEARN.map((e) => e.id),
  engine: E,
});

// boot
Store.init();
initDesktop();
{
  let saved = null;
  try { saved = JSON.parse(LS.get('machinerylab2.autosave') || 'null'); } catch { saved = null; }
  S.model = normalize(saved && saved.model && Array.isArray(saved.model.points) ? saved.model : LIBRARY[0].build());
  S.ws = saved ? saved.ws || 'design' : 'motion';
  S.sys = compileDesign();
  S.dof = E.dofInfo(S.sys);
  rebuildView();
  renderTree();
  $('#docName').value = S.model.name || 'Untitled mechanism';
  setWorkspace(S.ws);
  updateUndoButtons();
  fitView(false);
  requestAnimationFrame(() => requestAnimationFrame(() => fitView(false)));
  if (!saved) { S.lesson = 'fourbar'; renderInspector(); }
  if (!saved && S.ws === 'motion' && !matchMedia('(prefers-reduced-motion: reduce)').matches) play(true);
  if (LS.get(WELCOME_KEY) !== 'off' && !new URLSearchParams(location.search).has('nowelcome')) openWelcome(!!saved);
}
}
