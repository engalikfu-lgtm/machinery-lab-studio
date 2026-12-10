// Machinery Lab — LaTeX export of the engineering report, and a tiny zip writer to ship it with its figures.
// Pure functions (no DOM), so they run in the browser, in Electron and in the Node tests alike.
// The .tex compiles with pdfLaTeX (Overleaf's default), XeLaTeX or LuaLaTeX.

// ---------------------------------------------------------------- text → LaTeX
const GREEK = { 'α': 'alpha', 'β': 'beta', 'γ': 'gamma', 'δ': 'delta', 'ε': 'varepsilon', 'θ': 'theta', 'λ': 'lambda', 'μ': 'mu', 'π': 'pi', 'σ': 'sigma', 'τ': 'tau', 'φ': 'varphi', 'ω': 'omega', 'Δ': 'Delta', 'Φ': 'Phi', 'Ω': 'Omega' };
const SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
const SUP = { '²': '2', '³': '3', '¹': '1' };
const SYM = {
  '°': '\\ensuremath{^\\circ}', '±': '\\ensuremath{\\pm}', '×': '\\ensuremath{\\times}', '·': '\\ensuremath{\\cdot}', '−': '\\ensuremath{-}',
  '≤': '\\ensuremath{\\le}', '≥': '\\ensuremath{\\ge}', '≈': '\\ensuremath{\\approx}', '≠': '\\ensuremath{\\ne}', '→': '\\ensuremath{\\rightarrow}', '∞': '\\ensuremath{\\infty}',
  '–': '--', '—': '---', '’': "'", '‘': '`', '“': '``', '”': "''", '…': '\\ldots{}', '§': '\\S{}', 'µ': '\\ensuremath{\\mu}', '\u00A0': '~', '\u2009': '\\,', '\u202F': '\\,',
};
// escape plain text for LaTeX; Greek letters, dotted symbols (θ̇, ṡ), sub/superscripts and math signs become math
export function texText(s) {
  let out = '';
  const str = String(s ?? '').normalize('NFC');
  for (let i = 0; i < str.length; i++) {
    const ch = str[i], next = str[i + 1];
    // a letter followed by a combining dot (U+0307) or double dot (U+0308): a time derivative
    if (next === '̇' || next === '̈') {
      const base = GREEK[ch] ? `\\${GREEK[ch]}` : ch;
      out += `\\ensuremath{\\${next === '̇' ? 'dot' : 'ddot'}{${base}}}`; i++; continue;
    }
    if (ch === 'ṡ') { out += '\\ensuremath{\\dot{s}}'; continue; }
    if (GREEK[ch]) { out += `\\ensuremath{\\${GREEK[ch]}}`; continue; }
    if (SUB[ch]) { out += `\\textsubscript{${SUB[ch]}}`; continue; }
    if (SUP[ch]) { out += `\\textsuperscript{${SUP[ch]}}`; continue; }
    if (SYM[ch] !== undefined) { out += SYM[ch]; continue; }
    switch (ch) {
      case '\\': out += '\\textbackslash{}'; break;
      case '&': case '%': case '$': case '#': case '_': case '{': case '}': out += '\\' + ch; break;
      case '~': out += '\\textasciitilde{}'; break;
      case '^': out += '\\textasciicircum{}'; break;
      case '<': out += '\\textless{}'; break;
      case '>': out += '\\textgreater{}'; break;
      case '|': out += '\\textbar{}'; break;
      default: out += ch.charCodeAt(0) < 128 || /[\u00C0-\u017F]/.test(ch) ? ch : '';   // Latin accents pass; drop what pdfLaTeX cannot typeset
    }
  }
  return out;
}

// KaTeX source → amsmath source (KaTeX accepts a few things LaTeX needs spelled differently)
export function texMath(src) {
  return String(src ?? '')
    .replace(/\\(?:htmlClass|htmlId|htmlStyle|htmlData)\{[^}]*\}\{([^}]*)\}/g, '$1')
    .replace(/\\tag\{[^}]*\}/g, '')
    .trim();
}

const slug = (s) => String(s || 'mechanism').replace(/[^\w\- ]+/g, '').trim() || 'mechanism';

/**
 * Build the .tex for a report.
 * data: the object renderReport() returns as `data` (title, topic, meta, abstract, about, sections, results, checks, conclusions, refs)
 * figs: [{ file: 'figures/fig1.png', caption }] in the order the report numbers them (Fig. 1 = the mechanism drawing)
 */
export function buildLatex(data, figs = []) {
  const T = texText;
  const L = [];
  const fig = (k) => figs[k];
  L.push(`% ${data.title} — engineering report`,
    `% Exported from Machinery Lab Studio. Compile with pdfLaTeX (or upload this folder to Overleaf).`,
    `\\documentclass[11pt,a4paper]{article}`,
    `\\usepackage[T1]{fontenc}`, `\\usepackage[utf8]{inputenc}`, `\\usepackage{lmodern}`, `\\usepackage{microtype}`,
    `\\usepackage[margin=24mm]{geometry}`, `\\usepackage{amsmath,amssymb}`, `\\usepackage{graphicx}`, `\\usepackage{booktabs}`,
    `\\usepackage{float}`, `\\usepackage[font=small,labelfont=bf]{caption}`, `\\usepackage{enumitem}`,
    `\\usepackage{xcolor}`, `\\usepackage{fancyhdr}`, `\\usepackage{titlesec}`,
    `\\usepackage[hidelinks]{hyperref}`,
    `\\definecolor{copper}{HTML}{B45309}`, `\\definecolor{ink}{HTML}{29231E}`, `\\definecolor{dim}{HTML}{7A6E62}`,
    `\\definecolor{pass}{HTML}{15803D}`, `\\definecolor{review}{HTML}{9F1239}`,
    `\\titleformat{\\section}{\\large\\bfseries\\color{ink}}{\\color{copper}\\thesection}{0.8em}{}`,
    `\\pagestyle{fancy}\\fancyhf{}\\renewcommand{\\headrulewidth}{0.4pt}`,
    `\\fancyhead[L]{\\small\\color{dim}${T(data.title)}}\\fancyhead[R]{\\small\\color{dim}Engineering report}\\fancyfoot[C]{\\small\\thepage}`,
    `\\setlength{\\parskip}{0.45em}\\setlength{\\parindent}{0pt}`,
    `\\newcommand{\\pass}{\\textcolor{pass}{\\textbf{Pass}}}\\newcommand{\\review}{\\textcolor{review}{\\textbf{Review}}}\\newcommand{\\info}{\\textcolor{dim}{Info}}`,
    ``, `\\begin{document}`, ``);
  // title block
  L.push(`{\\small\\color{dim}\\MakeUppercase{Engineering report} \\textperiodcentered{} Machinery Lab Studio}\\par\\vspace{0.4em}`,
    `{\\LARGE\\bfseries\\color{ink} ${T(data.title)}}\\par\\vspace{0.5em}`,
    `{\\small\\color{dim} ${data.meta.map(T).join(' \\enspace\\textperiodcentered\\enspace ')}}\\par\\vspace{0.6em}`,
    `\\noindent\\rule{\\linewidth}{0.4pt}\\par`);
  if (data.abstract) L.push(`\\begin{quote}\\small ${T(data.abstract)}\\end{quote}`);
  let k = 0;
  const figure = () => {
    const f = fig(k++); if (!f) return;
    L.push(`\\begin{figure}[H]\\centering`, `\\includegraphics[width=\\linewidth]{${f.file}}`, `\\caption{${T(f.caption)}}`, `\\end{figure}`);
  };
  figure();   // Fig. 1: the mechanism
  if (data.about && data.about.paras.length) {
    L.push(`\\section{About this mechanism}`, ...data.about.paras.map(T));
    if (data.about.tryThis) L.push(`\\textbf{Try this:} ${T(data.about.tryThis)}`);
  }
  for (const s of data.sections) {
    L.push(`\\section{${T(s.h)}${s.ref ? `\\hfill{\\normalfont\\small\\color{dim}${T(s.ref)}}` : ''}}`);
    for (const b of s.blocks) {
      if (b.p) L.push(T(b.p), '');
      else if (b.eq) L.push(`\\begin{equation}`, texMath(b.eq), `\\end{equation}`);
      else if (b.note) L.push(`{\\small\\color{dim}${T(b.note)}}`, '');
    }
  }
  if (data.results) {
    L.push(`\\section{Results}`, T(data.results.intro), '');
    for (let i = 0; i < data.results.graphs; i++) figure();
    const tb = data.results.table;
    if (tb && tb.length) {
      L.push(`\\begin{table}[H]\\centering\\small`, `\\caption{Extremes over the computed run.}`, `\\begin{tabular}{lrrrl}`, `\\toprule`,
        `Quantity & Min & Max & Peak $|\\cdot|$ & Unit \\\\`, `\\midrule`,
        ...tb.map((r) => `${T(r.label)} & ${T(r.min)} & ${T(r.max)} & ${T(r.peak)} & ${T(r.unit)} \\\\`),
        `\\bottomrule`, `\\end{tabular}`, `\\end{table}`);
    }
  }
  if (data.checks && data.checks.length) {
    L.push(`\\section{Design checks}`, `\\begin{table}[H]\\centering\\small`, `\\begin{tabular}{p{0.26\\linewidth}p{0.24\\linewidth}p{0.3\\linewidth}l}`, `\\toprule`,
      `Check & Value & Criterion & Result \\\\`, `\\midrule`,
      ...data.checks.map((r) => `${T(r.name)} & ${T(r.value)} & ${T(r.rule)} & ${r.ok === true ? '\\pass' : r.ok === false ? '\\review' : '\\info'} \\\\`),
      `\\bottomrule`, `\\end{tabular}`, `\\end{table}`);
  }
  if (data.conclusions && data.conclusions.length) {
    L.push(`\\section{Conclusions}`, `\\begin{itemize}[leftmargin=1.4em]`, ...data.conclusions.map((t) => `\\item ${T(t)}`), `\\end{itemize}`);
  }
  if (data.refs && data.refs.length) {
    L.push(`\\section*{References}`, `\\begin{enumerate}[label={[\\arabic*]},leftmargin=2.2em]`, ...data.refs.map((r) => `\\item ${T(r)}`), `\\end{enumerate}`);
  }
  if (data.footnote) L.push(`{\\small\\color{dim}${T(data.footnote)}}`);
  L.push(``, `\\end{document}`, ``);
  return L.join('\n');
}

export const latexBundleName = (title) => `${slug(title)} report (LaTeX).zip`;

// ---------------------------------------------------------------- zip (store only, no compression: PNGs are already compressed)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
/** files: [{ name, data: string | Uint8Array }] → Uint8Array of a valid .zip */
export function makeZip(files, when = new Date()) {
  const enc = new TextEncoder();
  const dosTime = ((when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1)) & 0xffff;
  const dosDate = (((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate()) & 0xffff;
  const parts = [], central = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, dosTime, true); h.setUint16(12, dosDate, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
    h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, dosTime, true); c.setUint16(14, dosDate, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + data.length;
  }
  const csize = central.reduce((a, b) => a + b.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  const all = [...parts, ...central, new Uint8Array(e.buffer)];
  const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let p = 0;
  for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}

export const LATEX_README = (title) => `${title} — engineering report (LaTeX)

Files
  report.tex      the report, with every equation as editable LaTeX
  figures/*.png   the mechanism drawing and the result graphs

Make the PDF
  Overleaf: New Project > Upload Project > choose this .zip, then Recompile.
  On your computer: pdflatex report.tex   (run it twice so figure numbers settle)

Exported from Machinery Lab Studio — https://github.com/engalikfu-lgtm/machinery-lab-studio
`;
