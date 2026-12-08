// Machinery Lab — results plot drawn in the style of a MATLAB figure:
// boxed axes with inward ticks on all four sides, light grid, default MATLAB colour order,
// axis labels, a "northeast" legend and a data tip at the cursor.
export const MATLAB_COLORS = ['#0072BD', '#D95319', '#EDB120', '#7E2F8E', '#77AC30', '#4DBEEE', '#A2142F'];

function niceStep(range, target) {
  const raw = range / Math.max(1, target);
  const p = 10 ** Math.floor(Math.log10(raw || 1));
  return [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw) || 10 * p;
}
export function fmt(v, digits = 4) {
  if (!isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-3 || a >= 1e6)) return v.toExponential(2);
  return (+v.toPrecision(digits)).toString();
}

export function createPlot(canvas, { onPick } = {}) {
  const box = canvas.parentElement;
  let data = null, cursor = -1, hover = -1;
  const probe = document.createElement('span');
  probe.style.display = 'none';
  document.body.append(probe);
  const css = (n) => { probe.style.color = `var(${n})`; return getComputedStyle(probe).color; };
  const isDark = () => false;
  const FONT = 'Helvetica, Arial, "IBM Plex Sans", sans-serif';

  function draw() {
    const W = box.clientWidth, H = box.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dk = isDark();
    // MATLAB: figure grey-white around white axes (dark theme: navy figure, deep axes)
    const brutal = document.documentElement.dataset.theme === 'brutal';
    const figBg = css('--plot-fig'), axBg = css('--plot-ax'), axLine = css('--ink'), gridC = brutal ? 'rgba(17,17,17,.12)' : 'rgba(41,35,30,.12)', txt = css('--ink');
    g.fillStyle = figBg; g.fillRect(0, 0, W, H);
    g.font = `11px ${FONT}`;
    if (!data || !data.series.length || !data.x.values.length) {
      g.fillStyle = css('--dim'); g.textAlign = 'center';
      g.fillText(data && data.empty ? data.empty : 'Choose a result on the left to plot it', W / 2, H / 2);
      return;
    }
    const xs = data.x.values;
    let y0 = Infinity, y1 = -Infinity;
    for (const s of data.series) for (const v of s.values) if (isFinite(v)) { if (v < y0) y0 = v; if (v > y1) y1 = v; }
    if (!isFinite(y0)) { y0 = 0; y1 = 1; }
    if (y1 - y0 < 1e-7 * Math.max(Math.abs(y1), Math.abs(y0), 1e-9)) { const c = y0; y0 = c - (Math.abs(c) * 0.1 || 1); y1 = c + (Math.abs(c) * 0.1 || 1); }
    // MATLAB-like "tight on x, padded nice limits on y"
    const ysTmp = niceStep(y1 - y0, 6);
    y0 = Math.floor(y0 / ysTmp) * ysTmp; y1 = Math.ceil(y1 / ysTmp) * ysTmp;
    const xf = xs.filter(isFinite);
    let x0 = Math.min(...xf), x1 = Math.max(...xf);
    if (x1 - x0 < 1e-12) x1 = x0 + 1;
    const narrow = W < 520;
    const units = [...new Set(data.series.map((s) => s.unit).filter(Boolean))];
    const yLabel = data.series.length === 1 ? `${data.series[0].label}${data.series[0].unit ? ' [' + data.series[0].unit + ']' : ''}` : units.length === 1 ? `[${units[0]}]` : '';
    const ml = narrow ? 50 : 72, mr = 16, mt = 30, mb = narrow ? 28 : 42;
    const pw = W - ml - mr, ph = H - mt - mb;
    if (pw < 40 || ph < 30) return;
    const X = (v) => ml + ((v - x0) / (x1 - x0)) * pw, Y = (v) => mt + (1 - (v - y0) / (y1 - y0)) * ph;
    g.fillStyle = axBg; g.fillRect(ml, mt, pw, ph);
    // grid and ticks
    const ys = niceStep(y1 - y0, Math.max(2, ph / 38)), xsS = niceStep(x1 - x0, pw / (narrow ? 70 : 85));
    const tick = 5;
    g.lineWidth = 1;
    g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = txt;
    for (let v = Math.ceil(y0 / ys - 1e-9) * ys; v <= y1 + 1e-9 * ys; v += ys) {
      const y = Math.round(Y(v)) + 0.5;
      g.strokeStyle = gridC; g.beginPath(); g.moveTo(ml, y); g.lineTo(ml + pw, y); g.stroke();
      g.strokeStyle = axLine; g.beginPath(); g.moveTo(ml, y); g.lineTo(ml + tick, y); g.moveTo(ml + pw, y); g.lineTo(ml + pw - tick, y); g.stroke();
      g.fillText(fmt(Math.abs(v) < ys * 1e-6 ? 0 : v, 4), ml - 6, y);
    }
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (let v = Math.ceil(x0 / xsS - 1e-9) * xsS; v <= x1 + 1e-9 * xsS; v += xsS) {
      const x = Math.round(X(v)) + 0.5;
      g.strokeStyle = gridC; g.beginPath(); g.moveTo(x, mt); g.lineTo(x, mt + ph); g.stroke();
      g.strokeStyle = axLine; g.beginPath(); g.moveTo(x, mt + ph); g.lineTo(x, mt + ph - tick); g.moveTo(x, mt); g.lineTo(x, mt + tick); g.stroke();
      g.fillText(fmt(Math.abs(v) < xsS * 1e-6 ? 0 : v, 4), x, mt + ph + 5);
    }
    // axes box
    g.strokeStyle = axLine; g.lineWidth = brutal ? 2 : 1;
    g.strokeRect(ml + 0.5, mt + 0.5, pw - 1, ph - 1);
    // axis labels
    g.fillStyle = txt; g.font = `12px ${FONT}`;
    if (!narrow) { g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(`${data.x.label}${data.x.unit ? ' [' + data.x.unit + ']' : ''}`, ml + pw / 2, H - 4); }
    if (yLabel && !narrow) { g.save(); g.translate(14, mt + ph / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(yLabel.length > 60 ? yLabel.slice(0, 58) + '…' : yLabel, 0, 0); g.restore(); }
    if (data.title) { g.font = `bold 12px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(data.title, ml + pw / 2, mt / 2 + 1); }
    // series
    g.save();
    g.beginPath(); g.rect(ml + 1, mt + 1, pw - 2, ph - 2); g.clip();
    for (const s of data.series) {
      g.strokeStyle = s.color; g.lineWidth = brutal ? 2.2 : 1.5; g.lineJoin = 'round';
      g.beginPath();
      let pen = false;
      s.values.forEach((v, i) => {
        if (!isFinite(v) || !isFinite(xs[i])) { pen = false; return; }
        const px = X(xs[i]), py = Y(v);
        if (!pen) { g.moveTo(px, py); pen = true; } else g.lineTo(px, py);
      });
      g.stroke();
    }
    // cursor and data tip
    const ci = hover >= 0 ? hover : cursor;
    if (ci >= 0 && ci < xs.length) {
      const cx = X(xs[ci]);
      g.strokeStyle = dk ? 'rgba(214,223,235,.5)' : 'rgba(38,38,38,.45)'; g.lineWidth = 1; g.setLineDash([4, 3]);
      g.beginPath(); g.moveTo(cx, mt); g.lineTo(cx, mt + ph); g.stroke(); g.setLineDash([]);
      for (const s of data.series) {
        const v = s.values[ci];
        if (!isFinite(v)) continue;
        g.fillStyle = s.color; g.strokeStyle = axBg; g.lineWidth = 1.5;
        g.beginPath(); g.rect(cx - 3.5, Y(v) - 3.5, 7, 7); g.fill(); g.stroke();
      }
    }
    g.restore();
    if (ci >= 0 && ci < xs.length) {
      const lines = [`X ${fmt(xs[ci], 5)}`, ...data.series.map((s) => `Y ${fmt(s.values[ci], 5)}`)];
      g.font = `11px ${FONT}`;
      const tw = Math.max(...lines.map((l) => g.measureText(l).width)) + 12, th = lines.length * 14 + 6;
      const sv = data.series[0].values[ci];
      let tx = X(xs[ci]) + 10, ty = (isFinite(sv) ? Y(sv) : mt + 10) - th - 6;
      if (tx + tw > ml + pw) tx = X(xs[ci]) - tw - 10;
      ty = Math.max(mt + 2, Math.min(mt + ph - th - 2, ty));
      g.fillStyle = dk ? 'rgba(15,26,44,.95)' : 'rgba(255,255,255,.95)'; g.strokeStyle = axLine; g.lineWidth = 1;
      g.fillRect(tx, ty, tw, th); g.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);
      g.textAlign = 'left'; g.textBaseline = 'top';
      lines.forEach((l, i) => { g.fillStyle = i === 0 ? txt : data.series[i - 1].color; g.fillText(l, tx + 6, ty + 4 + i * 14); });
    }
    // legend, "northeast"
    if (data.series.length) {
      g.font = `11px ${FONT}`;
      const items = data.series.map((s) => `${s.label}${s.unit ? ' [' + s.unit + ']' : ''}`);
      const lw = Math.min(pw * 0.6, Math.max(...items.map((t) => g.measureText(t).width)) + 42), lh = items.length * 16 + 8;
      const lx = ml + pw - lw - 8, ly = mt + 8;
      g.fillStyle = axBg; g.strokeStyle = axLine; g.lineWidth = 1;
      g.fillRect(lx, ly, lw, lh); g.strokeRect(lx + 0.5, ly + 0.5, lw - 1, lh - 1);
      g.textAlign = 'left'; g.textBaseline = 'middle';
      items.forEach((t, i) => {
        const yy = ly + 12 + i * 16;
        g.strokeStyle = data.series[i].color; g.lineWidth = 1.5; g.beginPath(); g.moveTo(lx + 7, yy); g.lineTo(lx + 29, yy); g.stroke();
        g.fillStyle = txt;
        let tt = t; while (g.measureText(tt).width > lw - 42 && tt.length > 4) tt = tt.slice(0, -2);
        g.fillText(tt === t ? t : tt + '…', lx + 35, yy);
      });
    }
    view.geom = { ml, pw, x0, x1 };
  }
  const view = { geom: null };
  const idxAt = (e) => {
    if (!data || !view.geom) return -1;
    const r = canvas.getBoundingClientRect();
    const px = e.clientX - r.left;
    if (px < view.geom.ml || px > view.geom.ml + view.geom.pw) return -1;
    const xv = view.geom.x0 + ((px - view.geom.ml) / view.geom.pw) * (view.geom.x1 - view.geom.x0);
    let best = -1, bd = Infinity;
    data.x.values.forEach((v, i) => { const d = Math.abs(v - xv); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  canvas.addEventListener('pointermove', (e) => { const i = idxAt(e); if (i !== hover) { hover = i; draw(); } });
  canvas.addEventListener('pointerleave', () => { hover = -1; draw(); });
  canvas.addEventListener('click', (e) => { const i = idxAt(e); if (i >= 0 && onPick) onPick(i); });
  const ro = new ResizeObserver(draw);
  ro.observe(box);
  return {
    set(d) { data = d; draw(); },
    cursor(i) { if (i !== cursor) { cursor = i; draw(); } },
    redraw: draw,
  };
}
