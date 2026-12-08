// Machinery Lab — the drawing-board viewport: the XY plane, drawn in the active theme by draw2d.js.
import { drawScene, sceneBounds } from './draw2d.js';
import { THEMES } from './theme.js';
const S = 1000;
export function createView2D(vp) {
  const canvas = document.createElement('canvas');
  canvas.className = 'main';
  canvas.tabIndex = 0;
  vp.prepend(canvas);
  const g = canvas.getContext('2d');
  let W = 1, H = 1, zoom = 2, cx = 0, cy = 0, needs = true;
  let model = null, ptIndex = new Map(), P = null, traces = [], vectors = [], marks = [], ghost = null, sel = null, hover = null, gridOn = true;
  const view = { canvas, gridStep: 10, theme: THEMES.ivory, scale: 100, onRender: null, is2D: true, controls: { mouseButtons: { LEFT: -1 } } };
  const req = () => { needs = true; };
  const ro = new ResizeObserver(() => { W = vp.clientWidth; H = vp.clientHeight; req(); });
  ro.observe(vp);
  const cam = () => {
    const X = (x) => W / 2 + (x * S - cx) * zoom, Y = (y) => H / 2 - (y * S - cy) * zoom;
    X.inv = (px) => ((px - W / 2) / zoom + cx) / S; Y.inv = (py) => ((H / 2 - py) / zoom + cy) / S;
    return { X, Y, z: zoom * S };
  };
  view.worldToScreen = (x, y) => [W / 2 + (x * S - cx) * zoom, H / 2 - (y * S - cy) * zoom];
  view.screenToWorld = (px, py) => [((px - W / 2) / zoom + cx) / S, ((H / 2 - py) / zoom + cy) / S];
  view.pxPerMeter = () => zoom * S;
  view.isFront = () => true;
  view.request = req;
  view.setView = () => {};
  view.fit = (b) => {
    const w = Math.max((b[2] - b[0]) * S, 10), h = Math.max((b[3] - b[1]) * S, 10);
    cx = ((b[0] + b[2]) / 2) * S; cy = ((b[1] + b[3]) / 2) * S;
    zoom = Math.min((W * 0.72) / w, (H * 0.68) / h);
    req();
  };
  const pos = (id) => { const k = ptIndex.get(id); return k === undefined || !P ? null : [P[2 * k], P[2 * k + 1]]; };
  view.contentBounds = () => (model && P ? sceneBounds(model, pos, traces) : null);
  view.setTheme = (_dark, extent) => {
    const rough = Math.max(extent || 300, 20) / 30, p = 10 ** Math.floor(Math.log10(rough));
    view.gridStep = [1, 2, 5, 10].map((k) => k * p).find((s) => s >= rough) || 10 * p;
    req();
  };
  view.setThemeId = (id) => { view.theme = THEMES[id] || THEMES.ivory; req(); };
  view.setGridVisible = (v) => { gridOn = v; req(); };
  view.setModel = (m, info) => { model = m; ptIndex = info.ptIndex; view.scale = info.scale; if (!P || P.length !== m.points.length * 2) P = Float64Array.from(m.points.flatMap((p) => [p.x, p.y])); req(); };
  view.setPose = (pose) => { P = pose; req(); };
  view.setHighlight = (s, h) => { sel = s; hover = h; req(); };
  view.setTraces = (t) => { traces = t; req(); };
  view.setVectors = (v) => { vectors = v; req(); };
  view.setMarks = (m) => { marks = m; req(); };
  view.setGhost = (gh) => { ghost = gh; req(); };
  view.scene = () => ({ model, pos, traces, vectors, marks, P });
  view.snapshot = () => {
    // a crisp 2× picture on the theme's paper
    const c = document.createElement('canvas'), k = 2;
    c.width = W * k; c.height = H * k;
    const q = c.getContext('2d');
    q.fillStyle = view.theme.paper; q.fillRect(0, 0, c.width, c.height);
    q.scale(k, k);
    paint(q);
    return c.toDataURL('image/png');
  };

  // navigation: wheel zooms at the cursor; middle or right drag (or left in pan mode) pans
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const [wx, wy] = view.screenToWorld(px, py);
    zoom = Math.max(0.02, Math.min(400, zoom * Math.exp(-e.deltaY * 0.0015)));
    cx = wx * S - (px - W / 2) / zoom; cy = wy * S + (py - H / 2) / zoom;
    req();
  }, { passive: false });
  let pan = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 1 || e.button === 2 || (e.button === 0 && view.controls.mouseButtons.LEFT >= 0)) pan = { x: e.clientX, y: e.clientY, cx, cy };
  });
  addEventListener('pointermove', (e) => { if (pan) { cx = pan.cx - (e.clientX - pan.x) / zoom; cy = pan.cy + (e.clientY - pan.y) / zoom; req(); } });
  addEventListener('pointerup', () => { pan = null; });

  function paint(q) {
    const hidden = new Set(model ? model.links.filter((l) => l.hidden).map((l) => l.id) : []);
    drawScene(q, { model, pos, traces, vectors, marks, ghost, sel, hover, hiddenLinks: hidden }, cam(), view.theme, { grid: gridOn, W, H, gridStep: view.gridStep / S });
  }
  function draw() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    paint(g);
  }
  (function loop() { if (needs) { needs = false; draw(); if (view.onRender) view.onRender(); } requestAnimationFrame(loop); })();
  return view;
}
