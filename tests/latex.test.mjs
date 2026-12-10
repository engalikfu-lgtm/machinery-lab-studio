// LaTeX export: escaping, document structure, zip validity, and (when pdflatex is installed) a real compile.
import { texText, texMath, buildLatex, makeZip, crc32 } from '../app/latex.js';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('FAIL', m); } };

ok(texText('50% & $5_a #1 {x}') === '50\\% \\& \\$5\\_a \\#1 \\{x\\}', 'special characters are escaped');
ok(texText('θ₂ ≤ 140°') === '\\ensuremath{\\theta}\\textsubscript{2} \\ensuremath{\\le} 140\\ensuremath{^\\circ}', 'Greek, subscripts and signs become math');
ok(texText('θ\u0307') === '\\ensuremath{\\dot{\\theta}}', 'combining dot is a time derivative');
ok(texText('a b') === 'a b' && texText('a\u00A0b') === 'a~b', 'plain spaces stay breakable, no-break spaces tie');
ok(texMath('x \\tag{3}') === 'x', 'KaTeX-only \\tag is dropped');

const data = {
  title: 'Four-bar crank-rocker', meta: ['Four-bar linkage', '1 DOF', '1 drive', 'Kinematics', 'December 10, 2026'],
  abstract: 'A test report with 50% of the content & θ₂ symbols.', about: { paras: ['The crank turns fully.'], tryThis: 'Drag the coupler.' },
  sections: [{ h: 'Mobility', ref: 'Norton §2.4', blocks: [{ p: 'Kutzbach criterion:' }, { eq: 'M = 3\\,(n-1) - 2\\,j_1 - j_2' }, { note: 'Pins count once.' }] }],
  results: { intro: 'Computed over 2 s.', graphs: 1, table: [{ label: 'Speed |v|', unit: 'mm/s', min: '1.2', max: '269', peak: '269' }] },
  checks: [{ name: 'Grashof', value: '30 ≤ 40 mm', rule: 'S + L ≤ P + Q', ok: true }, { name: 'μ', value: '35°', rule: '40° ≤ μ ≤ 140°', ok: false }],
  conclusions: ['It works.'], refs: ['R. L. Norton, Design of Machinery.'], footnote: 'Computed by Machinery Lab.', figCaptions: [],
};
// a 1×1 PNG
const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
const figs = [{ file: 'figures/fig1.png', caption: 'The mechanism.' }, { file: 'figures/fig2.png', caption: 'Speed.' }];
const tex = buildLatex(data, figs);
ok(tex.includes('\\begin{document}') && tex.trim().endsWith('\\end{document}'), 'complete document');
ok((tex.match(/\\begin\{equation\}/g) || []).length === 1, 'one numbered equation');
ok(tex.includes('\\includegraphics[width=\\linewidth]{figures/fig2.png}'), 'result graph included');
ok(tex.includes('\\pass') && tex.includes('\\review'), 'check results marked');
let depth = 0, min = 0; for (const ch of tex.replace(/\\[{}]/g, '')) { if (ch === '{') depth++; if (ch === '}') depth--; min = Math.min(min, depth); }
ok(depth === 0 && min === 0, 'braces balance');

const zip = makeZip([{ name: 'report.tex', data: tex }, { name: 'figures/fig1.png', data: png }]);
const dv = new DataView(zip.buffer);
ok(dv.getUint32(0, true) === 0x04034b50, 'zip starts with a local header');
ok(dv.getUint32(zip.length - 22, true) === 0x06054b50 && dv.getUint16(zip.length - 12, true) === 2, 'zip ends with a directory of 2 entries');
ok(dv.getUint32(14, true) === crc32(new TextEncoder().encode(tex)), 'CRC of report.tex');

let compiled = 'skipped (no pdflatex)';
try { execFileSync('pdflatex', ['--version'], { stdio: 'ignore' }); compiled = null; } catch {}
if (compiled === null) {
  const dir = mkdtempSync(join(tmpdir(), 'mlab-tex-')); mkdirSync(join(dir, 'figures'));
  writeFileSync(join(dir, 'report.tex'), tex); figs.forEach((f) => writeFileSync(join(dir, f.file), png));
  try { execFileSync('pdflatex', ['-interaction=nonstopmode', '-halt-on-error', 'report.tex'], { cwd: dir, stdio: 'ignore' }); compiled = existsSync(join(dir, 'report.pdf')) ? 'pdf ok' : 'no pdf'; }
  catch { compiled = 'error'; }
  ok(compiled === 'pdf ok', 'pdflatex compiles the export');
}
console.log(`latex: ${pass} passed, ${fail} failed · compile: ${compiled}`);
process.exit(fail ? 1 : 0);
