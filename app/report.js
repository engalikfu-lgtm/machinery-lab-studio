// Machinery Lab — engineering report: theory, governing equations (KaTeX), figures and graphs for the open model.
// KaTeX from the jsDelivr CDN, loaded on first use; equations fall back to their TeX source if it cannot load.
const KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.mjs';
let katex = null, katexLoad = null;
const LOCAL = location.protocol === 'app:' || location.protocol === 'file:' || /(^|\.)github\.io$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);
// standalone builds ship KaTeX in ./vendor (works offline); the hosted page uses the CDN
export function loadKatex() {
  return (katexLoad = katexLoad || (LOCAL ? import('./vendor/katex/katex.mjs').catch(() => import(KATEX)) : import(KATEX)).then((m) => (katex = m.default)).catch(() => null));
}
import { theoryFor, TOPIC_OF, TOPIC_TITLE } from './theory.js';
import { createPlot, MATLAB_COLORS } from './plot.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f = (v, d = 4) => (v === undefined || v === null || !isFinite(v) ? '—' : (+(+v).toPrecision(d)).toString());
const tex = (src, display = true) => { if (!katex) return `<code class="rp-tex">${esc(src)}</code>`; try { return katex.renderToString(src, { displayMode: display, throwOnError: false, output: 'html' }); } catch { return `<code class="rp-tex">${esc(src)}</code>`; } };

const REFS = [
  'R. L. Norton, Design of Machinery: An Introduction to the Synthesis and Analysis of Mechanisms and Machines, McGraw-Hill. Chapters cited beside each section.',
  'R. G. Budynas and J. K. Nisbett, Shigley’s Mechanical Engineering Design, McGraw-Hill (stress, fatigue and buckling checks).',
  'P. E. Nikravesh, Computer-Aided Analysis of Mechanical Systems, Prentice Hall (constraint formulation and Lagrange multipliers).',
];
const REFS_HTML = '<li>R. L. Norton, <i>Design of Machinery: An Introduction to the Synthesis and Analysis of Mechanisms and Machines</i>, McGraw-Hill. Chapters cited beside each section.</li><li>R. G. Budynas and J. K. Nisbett, <i>Shigley’s Mechanical Engineering Design</i>, McGraw-Hill (stress, fatigue and buckling checks).</li><li>P. E. Nikravesh, <i>Computer-Aided Analysis of Mechanical Systems</i>, Prentice Hall (constraint formulation and Lagrange multipliers).</li>';
const FOOT = 'Computed by Machinery Lab’s planar multibody solver. Friction, joint clearance and link flexibility are not modelled. Theory text written for this report; equations are standard results.';

export function reportTopic(model, ctx) {
  const k = model.kind && TOPIC_OF[model.kind];
  if (k) return { id: k, kind: model.kind, title: TOPIC_TITLE[k] };
  if (ctx && ctx.fb) return { id: 'fourbar', kind: null, title: TOPIC_TITLE.fourbar };
  const moving = model.links.length;
  if ((model.sliders || []).length === 1 && moving === 2 && !(model.gears || []).length) return { id: 'slidercrank', kind: null, title: TOPIC_TITLE.slidercrank };
  if ((model.gears || []).length) return { id: 'gears', kind: null, title: TOPIC_TITLE.gears };
  if (!model.motors.length && model.links.length) return { id: 'pendulum', kind: null, title: TOPIC_TITLE.pendulum };
  return { id: 'general', kind: null, title: TOPIC_TITLE.general };
}

// Render the report into host. ctx is supplied by the app (see app.js openReport).
export async function renderReport(host, ctx) {
  await loadKatex();
  const topic = reportTopic(ctx.model, ctx);
  const c = ctx.numbers(topic);
  const sections = theoryFor(topic.id, c, topic.kind);
  let eqn = 0, fig = 0, h = '';
  const date = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  // the same content as plain data, for the LaTeX export (see latex.js)
  const data = { title: ctx.model.name || 'Mechanism', topic: topic.title, meta: [topic.title, `${c.dof} DOF`, `${c.drives} drive${c.drives === 1 ? '' : 's'}`, ctx.modeText, date], abstract: ctx.abstract(topic, c), about: null, sections, results: null, checks: [], conclusions: [], refs: REFS, footnote: FOOT, figCaptions: [] };
  h += `<header class="rp-head"><div class="rp-k">Engineering report · Machinery Lab</div><h1>${esc(ctx.model.name || 'Mechanism')}</h1>
    <div class="rp-meta"><span>${esc(topic.title)}</span><span>${c.dof} DOF</span><span>${c.drives} drive${c.drives === 1 ? '' : 's'}</span><span>${esc(ctx.modeText)}</span><span>${esc(date)}</span></div>
    <p class="rp-abs">${esc(ctx.abstract(topic, c))}</p></header>`;
  fig++;
  const cap1 = `${ctx.model.name || 'The mechanism'} ${ctx.hasMotion ? 'part-way through its cycle, with the traced paths' : 'in its design position'}.`;
  data.figCaptions.push(cap1);
  h += `<figure class="rp-fig"><canvas class="rp-draw" data-fig="mech" width="1200" height="560"></canvas><figcaption><b>Fig. ${fig}.</b> ${esc(cap1)}</figcaption></figure>`;
  let sn = 0;
  const about = [ctx.lesson && ctx.lesson.concept, ctx.model.description].filter(Boolean);
  if (about.length) data.about = { paras: about, tryThis: ctx.lesson && ctx.lesson.tryThis ? (Array.isArray(ctx.lesson.tryThis) ? ctx.lesson.tryThis.join(' ') : ctx.lesson.tryThis) : '' };
  if (about.length) { sn++; h += `<section><h2><span>${sn}</span>About this mechanism</h2>${about.map((t) => `<p>${esc(t)}</p>`).join('')}${ctx.lesson && ctx.lesson.tryThis ? `<p class="rp-try"><b>Try this:</b> ${esc(Array.isArray(ctx.lesson.tryThis) ? ctx.lesson.tryThis.join(' ') : ctx.lesson.tryThis)}</p>` : ''}</section>`; }
  for (const s of sections) {
    sn++;
    h += `<section><h2><span>${sn}</span>${esc(s.h)}${s.ref ? `<small>${esc(s.ref)}</small>` : ''}</h2>`;
    for (const b of s.blocks) {
      if (b.p) h += `<p>${esc(b.p)}</p>`;
      else if (b.eq) { eqn++; h += `<div class="rp-eq">${tex(b.eq)}<span class="rp-en">(${eqn})</span></div>`; }
      else if (b.note) h += `<p class="rp-note">${esc(b.note)}</p>`;
    }
    h += `</section>`;
  }
  // results: graphs
  const graphs = ctx.graphs(topic);
  if (graphs.length) {
    sn++;
    h += `<section><h2><span>${sn}</span>Results</h2><p>${esc(ctx.resultsIntro)}</p>`;
    data.results = { intro: ctx.resultsIntro, graphs: graphs.length, table: [] };
    for (const g of graphs) { data.figCaptions.push(g.caption); fig++; h += `<figure class="rp-fig"><div class="rp-plot" data-graph="${graphs.indexOf(g)}"><canvas></canvas></div><figcaption><b>Fig. ${fig}.</b> ${esc(g.caption)}</figcaption></figure>`; }
    const tbl = ctx.peakTable();
    data.results.table = tbl.map((r) => ({ label: r.label, unit: r.unit, min: f(r.min), max: f(r.max), peak: f(r.peak) }));
    if (tbl.length) h += `<table class="rp-tbl"><thead><tr><th>Quantity</th><th class="n">Min</th><th class="n">Max</th><th class="n">Peak |·|</th><th>Unit</th></tr></thead><tbody>${tbl.map((r) => `<tr><td>${esc(r.label)}</td><td class="n">${f(r.min)}</td><td class="n">${f(r.max)}</td><td class="n">${f(r.peak)}</td><td>${esc(r.unit)}</td></tr>`).join('')}</tbody></table><p class="rp-cap">Table 1. Extremes over the computed run.</p>`;
    h += `</section>`;
  }
  // design checks
  const checks = ctx.checks(topic, c);
  data.checks = checks;
  if (checks.length) {
    sn++;
    h += `<section><h2><span>${sn}</span>Design checks</h2><table class="rp-tbl"><thead><tr><th>Check</th><th>Value</th><th>Criterion</th><th>Result</th></tr></thead><tbody>${checks.map((r) => `<tr><td>${esc(r.name)}</td><td class="n">${esc(r.value)}</td><td>${esc(r.rule)}</td><td><span class="rp-v ${r.ok === true ? 'ok' : r.ok === false ? 'bad' : 'na'}">${r.ok === true ? 'Pass' : r.ok === false ? 'Review' : 'Info'}</span></td></tr>`).join('')}</tbody></table></section>`;
  }
  const concl = ctx.conclusions(topic, c);
  data.conclusions = concl;
  if (concl.length) { sn++; h += `<section><h2><span>${sn}</span>Conclusions</h2><ul>${concl.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>`; }
  h += `<section class="rp-refs"><h2>References</h2><ol>${REFS_HTML}</ol><p class="rp-note">${esc(FOOT)}</p></section>`;
  host.innerHTML = h;
  // figures
  host.querySelectorAll('canvas.rp-draw').forEach((cv) => ctx.drawFigure(cv));
  host.querySelectorAll('.rp-plot').forEach((box) => {
    const g = graphs[+box.dataset.graph];
    const p = createPlot(box.querySelector('canvas'));
    p.set({ x: g.x, series: g.series.map((s, i) => ({ ...s, color: MATLAB_COLORS[i % MATLAB_COLORS.length] })), title: g.title });
  });
  return { topic, equations: eqn, figures: fig, data };
}
