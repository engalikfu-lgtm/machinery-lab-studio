// Function-generator expression parser: numbers, operators, precedence and errors.
import { parseExpr } from '../app/apps.js';
const cases = [
  ['x^1.5', 4, 8], ['2.*x', 3, 6], ['x^2.', 3, 9], ['.5*x', 4, 2], ['1e3*x', 2, 2000], ['2.5e-1', 0, 0.25],
  ['-x^2', 3, -9], ['+x', 5, 5], ['2*-x', 3, -6], ['2^-1', 0, 0.5], ['1+2*3', 0, 7], ['(1+2)*3', 0, 9],
  ['sin(pi/2)', 0, 1], ['log10(x)', 100, 2], ['e', 0, Math.E],
];
const bad = ['', '2**x', 'foo(x)', '1+', '(x', 'x)', '2 x', '1.2.3', 'x$'];
let pass = 0, fail = 0;
for (const [src, x, want] of cases) {
  let got;
  try { got = parseExpr(src)(x); } catch (e) { got = 'ERR ' + e.message; }
  if (typeof got === 'number' && Math.abs(got - want) < 1e-12) pass++; else { fail++; console.log(`FAIL  ${src} at x=${x}: got ${got}, want ${want}`); }
}
for (const src of bad) {
  try { parseExpr(src); fail++; console.log(`FAIL  "${src}" should be rejected`); } catch { pass++; }
}
console.log(`expr: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
