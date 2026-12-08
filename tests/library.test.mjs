import * as E from '../app/engine.js';
import { LIBRARY } from '../app/library.js';
const matOf = (id) => E.MATERIALS.find((m) => m.id === id) || E.MATERIALS[2];
let bad = 0;
for (const ex of LIBRARY) {
  const m = ex.build();
  for (const l of m.links) {
    const P = l.points.map((id) => m.points.find((p) => p.id === id)).map((p) => [p.x, p.y]);
    l.mass = E.linkMassProps(P, l.width, l.thick, matOf(l.material).rho);
  }
  const sys = E.compile(m);
  const d = E.dofInfo(sys);
  const per = Math.max(...m.motors.map((mo) => E.lawPeriod(mo.law)), 0) || 2;
  let ok, msg, frames = 0, extra = '';
  if (m.motors.length) {
    const r = E.runKinematics(sys, { tEnd: per, steps: m.sim.steps || 180 });
    ok = r.status.ok; msg = r.status.message; frames = r.frames.length;
    if (ok) {
      const dyn = r.frames.map((f) => E.frameDynamics(sys, f));
      const eff = Object.keys(dyn[0].effort).map((k) => `${k}: peak ${Math.max(...dyn.map((q) => Math.abs(q.effort[k]))).toPrecision(3)}`).join(', ');
      extra = eff;
    }
  } else {
    const fs = E.compile(m, { forward: true });
    const r = E.runDynamics(fs, { tEnd: 1, steps: 200, substeps: 4 });
    ok = r.status.ok; msg = r.status.message; frames = r.frames.length;
  }
  if (!ok || d.freeDOF !== 0 && m.motors.length) bad++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${ex.title.padEnd(28)} DOF mech ${d.mechDOF} free ${d.freeDOF} red ${d.redundant}  frames ${frames} ${msg || ''} ${extra}`);
}
process.exit(bad ? 1 : 0);
