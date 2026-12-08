// Machinery Lab — the project flow board: four steps as nodes on a dotted drawing board,
// wired left to right. Clicking a node expands it into its workspace.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const POS_KEY = 'machinerylab2.flowpos';
const DEFAULT_POS = { design: [0, 60], motion: [350, 10], dynamics: [700, 110], report: [1050, 40] };

export function createFlow(host, api) {
  host.innerHTML = `
    <div class="fl-head">
      <div><div class="fl-k">Project flow</div><h2 class="fl-t"></h2><div class="fl-p"></div></div>
      <div class="fl-act"><button class="btn" data-a="library">Library</button><button class="btn" data-a="learn">Learn</button><button class="btn p" data-a="close">Go to workspace</button></div>
    </div>
    <div class="fl-board" tabindex="-1"><div class="fl-world"><svg class="fl-wires" aria-hidden="true"></svg></div></div>
    <div class="fl-help">Drag a step to rearrange the board · drag the background to pan · click a step to open it</div>`;
  const board = host.querySelector('.fl-board'), world = host.querySelector('.fl-world'), wires = host.querySelector('.fl-wires');
  let pos = {};
  try { pos = JSON.parse(localStorage.getItem(POS_KEY) || '{}'); } catch { pos = {}; }
  let pan = [0, 0], nodes = new Map();
  host.querySelector('.fl-act').addEventListener('click', (e) => { const a = e.target.closest('button')?.dataset.a; if (a) api.action(a); });

  function layoutFit() {
    // centre the default layout in the board on first show
    const r = board.getBoundingClientRect();
    const xs = Object.values({ ...DEFAULT_POS, ...pos }).map((p) => p[0]);
    const w = Math.max(...xs) + 280 - Math.min(...xs);
    pan = [Math.max(16, (r.width - w) / 2 - Math.min(...xs)), Math.max(10, r.height * 0.18)];
    world.style.transform = `translate(${pan[0]}px,${pan[1]}px)`;
  }
  function render() {
    const steps = api.steps(), proj = api.project();
    host.querySelector('.fl-t').textContent = proj.name;
    const done = steps.filter((s) => s.status === 'done').length;
    host.querySelector('.fl-p').innerHTML = `<span class="fl-bar"><i style="width:${(done / steps.length) * 100}%"></i></span>${done} of ${steps.length} steps complete · ${esc(proj.sub)}`;
    for (const n of nodes.values()) n.remove();
    nodes = new Map();
    steps.forEach((s, i) => {
      const p = pos[s.id] || DEFAULT_POS[s.id] || [40 + i * 320, 60];
      const n = document.createElement('article');
      n.className = `fl-node st-${s.status}`;
      n.dataset.id = s.id;
      n.style.left = p[0] + 'px'; n.style.top = p[1] + 'px';
      n.setAttribute('aria-label', `${s.title}: ${s.statusText}`);
      n.innerHTML = `
        <header class="fl-nh"><span class="fl-dot"></span><span class="fl-num">${String(i + 1).padStart(2, '0')}</span><b>${esc(s.title)}</b><span class="fl-ic">${s.icon}</span></header>
        <div class="fl-nb">
          <div class="fl-st">${s.status === 'done' ? '✓' : s.status === 'active' ? '●' : '○'} ${esc(s.statusText)}</div>
          <p class="fl-desc">${esc(s.desc)}</p>
          <dl>${s.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
          <button class="btn ${s.status === 'wait' ? '' : 'p'} fl-open">${esc(s.cta)} →</button>
        </div>
        <span class="fl-port in"></span><span class="fl-port out"></span>`;
      world.append(n);
      nodes.set(s.id, n);
      // drag by the header; a click (no movement) opens the step
      let drag = null;
      n.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        drag = { x: e.clientX, y: e.clientY, l: parseFloat(n.style.left), t: parseFloat(n.style.top), moved: false };
        n.setPointerCapture(e.pointerId);
        e.stopPropagation();
      });
      n.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 5) return;
        drag.moved = true; n.classList.add('dragging');
        n.style.left = drag.l + dx + 'px'; n.style.top = drag.t + dy + 'px';
        drawWires();
      });
      n.addEventListener('pointerup', () => {
        if (!drag) return;
        const moved = drag.moved; drag = null; n.classList.remove('dragging');
        if (moved) { pos[s.id] = [parseFloat(n.style.left), parseFloat(n.style.top)]; try { localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch {} }
        else expand(s.id);
      });
      n.querySelector('.fl-open').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); expand(s.id); } });
    });
    requestAnimationFrame(drawWires);
  }
  function drawWires() {
    const steps = api.steps();
    let h = '';
    for (let i = 0; i < steps.length - 1; i++) {
      const a = nodes.get(steps[i].id), b = nodes.get(steps[i + 1].id);
      if (!a || !b) continue;
      const x1 = a.offsetLeft + a.offsetWidth, y1 = a.offsetTop + 26, x2 = b.offsetLeft, y2 = b.offsetTop + 26;
      const dx = Math.max(60, Math.abs(x2 - x1) * 0.5);
      const live = steps[i].status === 'done';
      h += `<path class="fl-w${live ? ' live' : ''}" d="M${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}"/>`;
    }
    wires.innerHTML = h;
  }
  // pan the board by dragging its background
  let bp = null;
  board.addEventListener('pointerdown', (e) => { if (e.target.closest('.fl-node')) return; bp = { x: e.clientX, y: e.clientY, p: pan.slice() }; board.setPointerCapture(e.pointerId); board.classList.add('panning'); });
  board.addEventListener('pointermove', (e) => { if (!bp) return; pan = [bp.p[0] + e.clientX - bp.x, bp.p[1] + e.clientY - bp.y]; world.style.transform = `translate(${pan[0]}px,${pan[1]}px)`; });
  board.addEventListener('pointerup', () => { bp = null; board.classList.remove('panning'); });

  // expand a node into the full board, then hand over to its workspace
  function expand(id) {
    const n = nodes.get(id);
    if (!n) return;
    const r = n.getBoundingClientRect(), hr = host.getBoundingClientRect();
    const ghost = document.createElement('div');
    ghost.className = 'fl-ghost';
    ghost.innerHTML = n.querySelector('.fl-nh').outerHTML;
    Object.assign(ghost.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    document.body.append(ghost);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => {
      Object.assign(ghost.style, { left: hr.left + 'px', top: hr.top + 'px', width: hr.width + 'px', height: hr.height + 'px' });
      setTimeout(() => { api.open(id); ghost.classList.add('out'); setTimeout(() => ghost.remove(), 260); }, reduce ? 0 : 330);
    });
  }
  return {
    show() { host.hidden = false; render(); layoutFit(); setTimeout(() => (host.querySelector('.st-active .fl-open') || host.querySelector('.fl-open'))?.focus(), 30); },
    hide() { host.hidden = true; },
    refresh() { if (!host.hidden) render(); },
    get open() { return !host.hidden; },
  };
}
