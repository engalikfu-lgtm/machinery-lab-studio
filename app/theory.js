// Machinery Lab — theory and governing equations for the engineering report.
// Written for this app; equations are the standard results of planar kinematics and dynamics.
// Reference text for further reading: R. L. Norton, "Design of Machinery" (McGraw-Hill), chapters as noted.
// Each topic returns sections: { h, blocks: [{p}|{eq, n}|{list}|{note}] }. c carries this model's numbers.

const f = (v, d = 4) => (v === undefined || v === null || !isFinite(v) ? '—' : (+(+v).toPrecision(d)).toString());
const deg = Math.PI / 180;

export const TOPIC_OF = {
  fourbar: 'fourbar', hoeckens: 'fourbar', draglink: 'fourbar', doublerocker: 'fourbar', triplerocker: 'fourbar', locomotive: 'parallelogram',
  watt: 'straightline', roberts: 'straightline', chebyshev: 'straightline',
  slidercrank: 'slidercrank', oscyl: 'oscyl', shaper: 'quickreturn', whitworth: 'quickreturn', scotch: 'scotch',
  peaucellier: 'peaucellier', watt2: 'sixbar', stephenson: 'sixbar', fivebar: 'fivebar', toggle: 'toggle',
  planetary: 'planetary', gripper: 'gripper', excavator: 'hydraulic', jansen: 'jansen', pendulum: 'pendulum',
};
export const TOPIC_TITLE = {
  fourbar: 'Four-bar linkage', parallelogram: 'Parallelogram linkage', straightline: 'Approximate straight-line linkage',
  slidercrank: 'Slider-crank mechanism', oscyl: 'Oscillating-cylinder inversion', quickreturn: 'Quick-return mechanism', scotch: 'Scotch yoke',
  peaucellier: 'Exact straight-line inversor', sixbar: 'Six-bar linkage', fivebar: 'Five-bar (2-DOF) linkage', toggle: 'Toggle linkage',
  planetary: 'Epicyclic gear train', gears: 'Gear train', gripper: 'Gear-synchronised gripper', hydraulic: 'Cylinder-driven serial arm',
  jansen: 'Jansen eight-bar leg', pendulum: 'Free multibody dynamics', general: 'Planar multibody mechanism',
};

// ---- blocks shared by every report
function mobility(c) {
  return { h: 'Mobility', ref: 'Norton ch. 2', blocks: [
    { p: 'The number of independent inputs needed to define the position of every link follows from counting bodies and joints. For planar mechanisms the Kutzbach (Gruebler) criterion is:' },
    { eq: 'M = 3\\,(n-1) - 2\\,j_1 - j_2', n: 'M' },
    { p: `Here n counts all bodies including the ground, j₁ the full joints (pins, counted once for each extra body sharing them) and j₂ the half joints (a point running on a line or in a slot, and gear meshes). For this model n = ${c.n}, j₁ = ${c.j1}, j₂ = ${c.j2}, so` },
    { eq: `M = 3(${c.n}-1) - 2(${c.j1}) - ${c.j2} = ${c.kutz}` },
    { p: c.kutz === c.dof ? `The solver finds the same mobility from the rank of the constraint Jacobian: ${c.dof} DOF${c.drives ? `, driven by ${c.drives} actuator${c.drives > 1 ? 's' : ''}` : ''}.` : `The rank of the constraint Jacobian gives ${c.dof} DOF instead. The difference comes from special geometry (parallel or equal links) that makes ${Math.abs(c.dof - c.kutz)} constraint${Math.abs(c.dof - c.kutz) > 1 ? 's' : ''} redundant, which the counting formula cannot see.` },
  ] };
}
function solverMethod() {
  return { h: 'Solution method', ref: 'Norton ch. 4–6, 11', blocks: [
    { p: 'Each body is described by the coordinates of its points (natural coordinates q). Rigid links, pins, sliders, gears and drivers become constraint equations Φ(q, t) = 0, solved at each instant by Newton–Raphson:' },
    { eq: '\\Phi_q\\,\\Delta q = -\\Phi(q,t), \\qquad q \\leftarrow q + \\Delta q', n: 'NR' },
    { p: 'Differentiating the constraints once and twice in time gives linear equations for velocity and acceleration, with the same Jacobian Φ_q:' },
    { eq: '\\Phi_q\\,\\dot q = -\\Phi_t, \\qquad \\Phi_q\\,\\ddot q = -(\\Phi_q\\dot q)_q\\,\\dot q - 2\\Phi_{qt}\\dot q - \\Phi_{tt} \\equiv \\gamma' },
    { p: 'Forces follow from the equations of motion with Lagrange multipliers λ. With the motion prescribed (inverse dynamics), the multipliers are the joint reactions, and the multiplier of a driver is the torque or force that the actuator must supply:' },
    { eq: 'M\\,\\ddot q + \\Phi_q^{\\mathsf T}\\lambda = Q_{\\text{ext}}, \\qquad T_{\\text{drive}} = \\lambda_d\\,\\frac{\\partial \\Phi_d}{\\partial \\theta}', n: 'EOM' },
  ] };
}

// ---- four-bar
function fourbar(c) {
  const s = [];
  const fb = c.fb;
  s.push({ h: 'Grashof condition', ref: 'Norton §2.14', blocks: [
    { p: 'Let S be the shortest link, L the longest, and P, Q the other two. The linkage can make at least one full revolution relative to the ground only if' },
    { eq: 'S + L \\le P + Q', n: 'G' },
    fb ? { p: `For this linkage S + L = ${f(c.gr.S + c.gr.L)} mm and P + Q = ${f(c.gr.P + c.gr.Q)} mm: it is ${c.gr.type === 'Grashof' ? 'Grashof' : c.gr.type === 'change-point' ? 'a change-point linkage (equality), which can flip between branches at its collinear positions' : 'non-Grashof, so no link turns fully: all three moving links rock (triple rocker)'}${c.fbClass ? `, classified as a ${c.fbClass}` : ''}.` } : { p: 'In a Grashof linkage, the class depends on which link is the shortest: the ground gives a double-crank (drag link), a link next to the ground gives a crank-rocker, and the coupler gives a double-rocker.' },
  ] });
  s.push({ h: 'Position analysis', ref: 'Norton §4.5', blocks: [
    { p: 'With link lengths a (input crank), b (coupler), c (output rocker), d (ground) and angles measured from the ground line, the loop closes when the vectors sum to zero:' },
    { eq: 'a\\,e^{j\\theta_2} + b\\,e^{j\\theta_3} - c\\,e^{j\\theta_4} - d = 0', n: 'loop' },
    { p: 'Eliminating θ₃ gives Freudenstein’s equation, which relates the output angle θ₄ directly to the input θ₂:' },
    { eq: 'K_1\\cos\\theta_4 - K_2\\cos\\theta_2 + K_3 = \\cos(\\theta_2-\\theta_4)', n: 'F' },
    { eq: 'K_1 = \\frac{d}{a},\\quad K_2 = \\frac{d}{c},\\quad K_3 = \\frac{a^2-b^2+c^2+d^2}{2ac}' },
    fb ? { eq: `K_1 = ${f(fb.d / fb.a)},\\quad K_2 = ${f(fb.d / fb.c)},\\quad K_3 = ${f((fb.a ** 2 - fb.b ** 2 + fb.c ** 2 + fb.d ** 2) / (2 * fb.a * fb.c))}` } : null,
    { p: 'Writing the cosines with the tangent half-angle gives a quadratic, so each input angle has two solutions, the open and the crossed circuit:' },
    { eq: '\\theta_4 = 2\\arctan\\!\\left(\\frac{-B \\pm \\sqrt{B^2-4AC}}{2A}\\right)', n: 'θ4' },
    { eq: 'A = \\cos\\theta_2 - K_1 - K_2\\cos\\theta_2 + K_3,\\qquad B = -2\\sin\\theta_2,\\qquad C = K_1-(K_2+1)\\cos\\theta_2 + K_3' },
    { p: 'When B² − 4AC < 0 the loop cannot close: that input angle lies beyond a toggle position, which is why a non-Grashof input only rocks.' },
  ] });
  s.push({ h: 'Velocity and acceleration', ref: 'Norton §6.7, §7.3', blocks: [
    { p: 'Differentiating the loop equation once gives the angular velocities of the coupler and the rocker for an input speed ω₂:' },
    { eq: '\\omega_3 = \\frac{a\\,\\omega_2}{b}\\,\\frac{\\sin(\\theta_4-\\theta_2)}{\\sin(\\theta_3-\\theta_4)}, \\qquad \\omega_4 = \\frac{a\\,\\omega_2}{c}\\,\\frac{\\sin(\\theta_2-\\theta_3)}{\\sin(\\theta_4-\\theta_3)}', n: 'ω' },
    { p: 'The velocity of a coupler point P at distance p and angle δ₃ from joint A is' },
    { eq: '\\vec V_P = j\\,a\\,\\omega_2\\,e^{j\\theta_2} + j\\,p\\,\\omega_3\\,e^{j(\\theta_3+\\delta_3)}' },
    { p: 'A second differentiation gives the angular accelerations; the solver evaluates the equivalent matrix form at every frame, including any coupler-point and normal (centripetal) terms.' },
  ] });
  s.push({ h: 'Transmission angle', ref: 'Norton §3.3', blocks: [
    { p: 'The transmission angle μ is the angle between the coupler and the output rocker. Force is transmitted best at μ = 90°; near 0° or 180° the linkage approaches a toggle and the joint forces grow without bound. From the triangle formed by the coupler, the rocker and the diagonal AO₄:' },
    { eq: '\\cos\\mu = \\frac{b^2 + c^2 - a^2 - d^2 + 2ad\\cos\\theta_2}{2bc}', n: 'μ' },
    { p: c.mu ? `Over the computed cycle μ ranges from ${f(c.mu.min, 3)}° to ${f(c.mu.max, 3)}°. A common design rule keeps μ between 40° and 140°: this linkage ${c.mu.min >= 40 && c.mu.max <= 140 ? 'meets it' : 'falls outside it, so expect high joint forces near the worst position'}.` : 'Keep μ between about 40° and 140° over the working range.' },
  ] });
  if (c.Q) s.push({ h: 'Time ratio', ref: 'Norton §3.4', blocks: [
    { p: 'In a crank-rocker driven at constant speed, the rocker’s two extreme positions split the crank revolution into two unequal arcs, 180° + β and 180° − β, where β is the angle between the two toggle positions of the crank. The ratio of the times is' },
    { eq: 'Q = \\frac{180^\\circ + \\beta}{180^\\circ - \\beta}', n: 'Q' },
    { p: `From the computed motion, Q = ${f(c.Q, 4)} with a rocker swing of ${f(c.swing, 4)}°.` },
  ] });
  s.push({ h: 'Mechanical advantage', ref: 'Norton §3.3', blocks: [
    { p: 'Neglecting friction and inertia, the power in equals the power out, so the torque ratio is the inverse of the velocity ratio. It becomes infinite at a toggle position (ω₄ → 0), the principle behind clamps and stone crushers:' },
    { eq: '\\frac{T_4}{T_2} = \\frac{\\omega_2}{\\omega_4} = \\frac{c\\,\\sin(\\theta_4-\\theta_3)}{a\\,\\sin(\\theta_2-\\theta_3)}' },
  ] });
  return s;
}
function parallelogram(c) {
  return [{ h: 'Parallelogram linkage', ref: 'Norton §2.14', blocks: [
    { p: 'When opposite links are equal (a = c and b = d), S + L = P + Q: a change-point Grashof linkage. In the parallel (open) branch the coupler stays parallel to the ground, so every coupler point traces a circle of radius a and the coupler translates without rotating:' },
    { eq: '\\theta_3 = 0,\\qquad \\theta_4 = \\theta_2,\\qquad \\omega_4 = \\omega_2' },
    { p: 'At the two collinear positions (θ₂ = 0° and 180°) the linkage can switch to the crossed (anti-parallelogram) branch. Locomotive side rods avoid this by driving a second parallelogram with cranks set 90° apart (quartering): when one side is at dead centre, the other has full leverage.' },
  ] }, ...fourbar(c).slice(2, 4)];
}
function straightline(c, kind) {
  const prop = {
    watt: 'Watt’s linkage uses two equal rockers pivoted on opposite sides and a coupler between them. Its midpoint traces a figure-eight whose central part is nearly straight.',
    roberts: 'Roberts’ linkage has equal rockers and a triangular coupler with sides equal to the rockers; the coupler apex runs along a nearly straight line between the ground pivots.',
    chebyshev: 'Chebyshev’s linkage uses proportions ground : rocker : coupler = 4 : 5 : 2, with the rockers crossed; the midpoint of the coupler moves on a nearly straight line parallel to the ground.',
  }[kind] || 'A coupler point of a suitably proportioned four-bar moves along a nearly straight path over part of the cycle.';
  return [{ h: 'Approximate straight-line motion', ref: 'Norton §3.7', blocks: [
    { p: prop },
    { p: 'The coupler point P is found from the position solution, and the straightness of its path is measured by the deviation of P from its best-fit line over the useful range:' },
    { eq: '\\vec R_P = a\\,e^{j\\theta_2} + p\\,e^{j(\\theta_3+\\delta_3)}, \\qquad \\varepsilon = \\max_i\\, \\lvert \\hat n \\cdot (\\vec R_{P,i} - \\vec R_0) \\rvert', n: 'P' },
    { p: 'Such linkages guided early steam-engine piston rods before accurate slideways could be machined; today they appear in suspensions (Watt’s link) and walking machines.' },
  ] }, ...fourbar(c).slice(0, 3)];
}

// ---- slider-crank family
function slidercrank(c) {
  const sc = c.sc;
  return [{ h: 'Position', ref: 'Norton §4.6', blocks: [
    { p: 'For crank radius a, connecting rod b and offset e (slider line above the crank centre), the slider position along its line for crank angle θ₂ is' },
    { eq: 'x = a\\cos\\theta_2 + \\sqrt{b^2 - (a\\sin\\theta_2 - e)^2}', n: 'x' },
    { eq: '\\sin\\theta_3 = \\frac{e - a\\sin\\theta_2}{b}' },
    sc ? { p: `Here a = ${f(sc.a)} mm, b = ${f(sc.b)} mm, e = ${f(sc.e)} mm, so the ratio a/b = ${f(sc.a / sc.b, 3)} and the stroke is ${f(sc.stroke)} mm${Math.abs(sc.e) < 1e-6 ? ' (= 2a for an in-line crank)' : ''}.` } : null,
  ] }, { h: 'Velocity and acceleration', ref: 'Norton §6.7, §13.2', blocks: [
    { p: 'Differentiating gives the exact slider velocity. For an in-line crank turning at constant ω, a binomial expansion of the square root gives the well-known approximation of the piston acceleration, accurate to a few percent for a/b < 1/3:' },
    { eq: '\\dot x = -a\\,\\omega\\left(\\sin\\theta_2 + \\frac{a\\sin 2\\theta_2}{2\\sqrt{b^2 - a^2\\sin^2\\theta_2}}\\right)' },
    { eq: '\\ddot x \\approx -a\\,\\omega^2\\left(\\cos\\theta_2 + \\frac{a}{b}\\cos 2\\theta_2\\right)', n: 'a' },
    { p: 'The second-harmonic term (a/b) cos 2θ₂ makes the acceleration larger at top dead centre than at bottom dead centre; it is the source of the secondary shaking force in engines.' },
  ] }, { h: 'Forces and crank torque', ref: 'Norton ch. 13', blocks: [
    { p: 'A force F on the piston (gas pressure p acting on bore area A, plus the piston’s inertia) is carried by the connecting rod at angle θ₃. Its side component presses the piston on the cylinder wall, and the crank torque is' },
    { eq: 'F_g = p\\,A, \\qquad N = F\\tan\\theta_3, \\qquad T_2 = F\\,\\frac{a\\,\\sin(\\theta_2 - \\theta_3)}{\\cos\\theta_3}', n: 'T' },
    { p: 'The torque is zero at both dead centres (θ₂ = 0°, 180°), so a single-cylinder engine needs a flywheel to carry it through them.' },
  ] }];
}
function oscyl(c) {
  return [{ h: 'Oscillating-cylinder inversion', ref: 'Norton §2.12', blocks: [
    { p: 'Grounding a different link of the slider-crank gives an inversion. Here the cylinder pivots on the ground and the piston rod slides in it, as in an oscillating steam engine or a hydraulic actuator. With crank radius a and pivot distance d, the rod length and the cylinder angle are' },
    { eq: 's = \\sqrt{a^2 + d^2 - 2ad\\cos\\theta_2}, \\qquad \\tan\\varphi = \\frac{a\\sin\\theta_2}{d - a\\cos\\theta_2}', n: 's' },
    { p: 'Differentiating, the sliding speed in the cylinder and the cylinder’s swing rate are' },
    { eq: '\\dot s = \\frac{a\\,d\\,\\omega_2\\sin\\theta_2}{s}, \\qquad \\dot\\varphi = \\frac{a\\,\\omega_2\\,(d\\cos\\theta_2 - a)}{s^2}' },
    { p: 'Driven from the cylinder instead (a hydraulic ram), the same relations give the crank torque T = F·ṡ/ω₂ for a cylinder force F.' },
  ] }];
}
function quickreturn(c, kind) {
  return [{ h: 'Quick-return action', ref: 'Norton §3.4', blocks: [
    kind === 'shaper'
      ? { p: 'In the crank-shaper the slotted lever pivots at a distance d below the crank centre, with d > a. The lever reaches its extreme positions when it is tangent to the crank-pin circle, so the crank turns through 360° − 2 arccos(a/d) on the slow cutting stroke and 2 arccos(a/d) on the fast return:' }
      : { p: 'In the Whitworth mechanism the slotted link pivots inside the crank circle (d < a), so it turns fully but not uniformly. A rod from the slotted link drives the ram, and its two dead positions split the crank revolution unequally.' },
    kind === 'shaper' ? { eq: 'Q = \\frac{360^\\circ - 2\\arccos(a/d)}{2\\arccos(a/d)}', n: 'Q' } : { eq: 'Q = \\frac{\\Delta\\theta_{2,\\text{forward}}}{\\Delta\\theta_{2,\\text{return}}}', n: 'Q' },
    { p: c.Q ? `From the computed motion of the ram, the time ratio is Q = ${f(c.Q, 4)}.` : 'The time ratio is measured from the computed ram motion.' },
    { p: 'Position of the slotted link follows from the triangle of crank, pivot distance and the sliding block:' },
    { eq: '\\tan\\theta_4 = \\frac{a\\sin\\theta_2}{a\\cos\\theta_2 + d}, \\qquad r = \\sqrt{a^2 + d^2 + 2ad\\cos\\theta_2}' },
  ] }, ...slidercrank({ ...c, sc: null }).slice(1, 2)];
}
function scotch() {
  return [{ h: 'Simple harmonic motion', ref: 'Norton §2.17', blocks: [
    { p: 'The Scotch yoke is a slider-crank with an infinitely long connecting rod: the crank pin slides in a slot perpendicular to the yoke’s line of motion. The output is exactly harmonic:' },
    { eq: 'x = a\\cos\\theta_2, \\qquad \\dot x = -a\\,\\omega\\sin\\theta_2, \\qquad \\ddot x = -a\\,\\omega^2\\cos\\theta_2', n: 'x' },
    { p: 'Compared with a slider-crank of the same stroke, there is no second harmonic, so the peak acceleration is lower and the shaking force is purely first order. The price is sliding contact in the slot, which wears and adds friction.' },
  ] }];
}
function peaucellier(c) {
  return [{ h: 'Inversion and exact straight lines', ref: 'Norton §3.7', blocks: [
    { p: 'The Peaucellier–Lipkin cell has two long links of length L from the fixed pole O and a rhombus of side s. By symmetry O, A and B stay collinear, and the cell keeps the product of their distances constant:' },
    { eq: '\\overline{OA}\\cdot\\overline{OB} = L^2 - s^2 = k^2', n: 'inv' },
    { p: 'B is therefore the geometric inverse of A in a circle of radius k. A crank of length r pivoted at distance r from O makes A move on a circle through O, and the inverse of a circle through the pole is a straight line, so B moves on an exact line perpendicular to the crank’s ground line, at distance' },
    { eq: 'x_B = \\frac{k^2}{2r}' },
    { p: 'It was the first planar linkage to draw a true straight line (1864). The approximate straight-line linkages trade this exactness for fewer links.' },
  ] }];
}
function sixbar(c, kind) {
  return [{ h: 'Six-bar structure', ref: 'Norton §2.13', blocks: [
    { p: 'A one-DOF six-bar has n = 6 bodies and j₁ = 7 pins, so M = 3·5 − 2·7 = 1. It contains two ternary links. If they share a joint it is a Watt chain; if they do not, a Stephenson chain. Grounding different links gives the Watt I–II and Stephenson I–III inversions.' },
    kind === 'watt2'
      ? { p: 'This Watt-II linkage is two four-bars in series: the rocker of the first is the crank of the second. Its position is solved one loop after the other, and the overall velocity ratio is the product of the two stage ratios:' }
      : { p: 'In the Stephenson-III arrangement the second loop is not driven by a single link of the first, so the two loop equations must be solved together:' },
    kind === 'watt2'
      ? { eq: '\\frac{\\omega_6}{\\omega_2} = \\frac{\\omega_4}{\\omega_2}\\cdot\\frac{\\omega_6}{\\omega_4}', n: 'ω' }
      : { eq: '\\begin{cases} a\\,e^{j\\theta_2} + b\\,e^{j\\theta_3} - c\\,e^{j\\theta_4} - d = 0 \\\\ a\\,e^{j\\theta_2} + p\\,e^{j(\\theta_3+\\delta)} + e\\,e^{j\\theta_5} - f\\,e^{j\\theta_6} - \\vec R_{O_6} = 0 \\end{cases}', n: 'loops' },
    { p: 'Six-bars give dwells, larger output swings and better transmission angles than a four-bar can reach alone.' },
  ] }];
}
function fivebar(c) {
  return [{ h: 'Two-degree-of-freedom linkage', ref: 'Norton §2.13', blocks: [
    { p: 'With five bodies and five pins, M = 3·4 − 2·5 = 2: both proximal links must be driven to fix the end point E. As a parallel robot, the inverse kinematics are two independent two-link problems; for a proximal link of length l₁ from base B_i and a distal link l₂:' },
    { eq: '\\theta_i = \\operatorname{atan2}(E_y - B_{iy},\\,E_x - B_{ix}) \\pm \\arccos\\!\\left(\\frac{l_1^2 + |E-B_i|^2 - l_2^2}{2\\,l_1\\,|E-B_i|}\\right)', n: 'IK' },
    { p: 'The forward kinematics intersect two circles of radius l₂ about the elbows. The Jacobian J maps joint rates to end-point velocity, V_E = J·θ̇. Where a leg stretches straight, J loses rank (a workspace boundary); where the two distal links line up, the end point gains an uncontrolled direction and the actuator torques grow without bound.' },
  ] }];
}
function toggle(c) {
  return [{ h: 'Toggle and mechanical advantage', ref: 'Norton §3.3', blocks: [
    { p: 'A toggle linkage works near the position where two links become collinear. From virtual work, the output force for an input force or torque is set by the ratio of the input and output velocities:' },
    { eq: 'F_{\\text{out}}\\,\\delta s_{\\text{out}} = T_{\\text{in}}\\,\\delta\\theta_{\\text{in}} \\;\\Rightarrow\\; F_{\\text{out}} = T_{\\text{in}}\\,\\frac{\\dot\\theta_{\\text{in}}}{\\dot s_{\\text{out}}}', n: 'VW' },
    { p: 'As the links straighten, ṡ_out → 0 while the input still moves, so the clamping force grows without limit for a finite handle force. In practice the links stop just past dead centre against a stop, which also locks the clamp.' },
  ] }];
}
function gearsBlocks(c) {
  const g = c.gear;
  return { h: 'Gear geometry and meshing', ref: 'Norton ch. 9', blocks: [
    { p: 'Involute teeth satisfy the fundamental law of gearing: the common normal at the contact point always passes through the pitch point, so the velocity ratio stays constant. For module m, tooth count N and pressure angle φ:' },
    { eq: 'd = m\\,N, \\qquad d_b = d\\cos\\varphi, \\qquad p_c = \\pi m, \\qquad a = m, \\qquad b = 1.25\\,m', n: 'geom' },
    { eq: 'C = \\frac{m\\,(N_1 + N_2)}{2}, \\qquad m_V = \\frac{\\omega_2}{\\omega_1} = -\\frac{N_1}{N_2}', n: 'ratio' },
    { p: 'The contact ratio, the average number of tooth pairs in contact, should be at least about 1.2 for smooth running:' },
    { eq: 'm_p = \\frac{\\sqrt{r_{a1}^2 - r_{b1}^2} + \\sqrt{r_{a2}^2 - r_{b2}^2} - C\\sin\\varphi}{\\pi\\,m\\cos\\varphi}', n: 'mp' },
    g ? { p: `First mesh in this model: N₁ = ${g.NA}, N₂ = ${g.NB}${g.module ? `, m = ${f(g.module)} mm, C = ${f((g.module * (g.NA + g.NB)) / 2)} mm` : ''}, ratio ${f(g.NB / g.NA, 4)} : 1${g.mp ? `, contact ratio ${f(g.mp, 3)}` : ''}.` } : null,
  ] };
}
function planetary(c) {
  return [{ h: 'Epicyclic train', ref: 'Norton §9.9', blocks: [
    { p: 'In a planetary set the planet axis turns with the carrier. Willis’ method writes the ordinary gear ratio relative to the carrier arm, which gives the speeds of sun, ring and carrier:' },
    { eq: '\\frac{\\omega_{\\text{ring}} - \\omega_{\\text{arm}}}{\\omega_{\\text{sun}} - \\omega_{\\text{arm}}} = -\\frac{N_{\\text{sun}}}{N_{\\text{ring}}}', n: 'W' },
    { p: 'With the ring fixed and the sun as input:' },
    { eq: '\\frac{\\omega_{\\text{arm}}}{\\omega_{\\text{sun}}} = \\frac{N_{\\text{sun}}}{N_{\\text{sun}} + N_{\\text{ring}}}, \\qquad N_{\\text{ring}} = N_{\\text{sun}} + 2N_{\\text{planet}}' },
    { p: 'Equal tooth spacing with k planets needs (N_sun + N_ring)/k to be a whole number. Sharing the load among several planets makes epicyclic trains compact for their torque.' },
  ] }, gearsBlocks(c)];
}
function gripper(c) {
  return [{ h: 'Synchronised parallel jaws', ref: 'Norton ch. 3, ch. 9', blocks: [
    { p: 'Two equal gears couple the finger drives so that they turn equally and oppositely (m_V = −1), keeping the jaws symmetric about the centre line. Each finger is a parallelogram, so the jaw pad translates and stays parallel to the other one.' },
    { p: 'For a grip force F on each jaw and no friction, virtual work over a small closing motion gives the servo torque:' },
    { eq: 'T_{\\text{servo}}\\,\\omega = 2\\,F\\,v_{\\text{jaw}} \\;\\Rightarrow\\; T_{\\text{servo}} = 2F\\,\\frac{v_{\\text{jaw}}}{\\omega}', n: 'T' },
    { p: 'The ratio v_jaw/ω is the effective lever arm; it varies with the finger angle, so the grip force at constant torque changes as the jaws close. The dynamics results below include it automatically.' },
  ] }, gearsBlocks(c)];
}
function hydraulic(c) {
  return [{ h: 'Cylinder forces and joint torques', ref: 'Norton ch. 11', blocks: [
    { p: 'Each hydraulic cylinder pushes along its own axis. About the joint it drives, its torque is the force times the perpendicular distance h from the joint to the cylinder line:' },
    { eq: 'T_j = F\\,h, \\qquad h = \\lvert \\vec r_{jA} \\times \\hat u \\rvert', n: 'T' },
    { eq: 'F_{\\text{extend}} = p\\,\\frac{\\pi D^2}{4}, \\qquad F_{\\text{retract}} = p\\,\\frac{\\pi (D^2 - d_r^2)}{4}', n: 'F' },
    { p: 'Because h changes with posture, the cylinder force needed to hold or move the same load changes strongly over the stroke. The largest force usually occurs with the arm stretched out, where the static moment of the boom and stick weight is greatest:' },
    { eq: 'M_{\\text{static}} = \\sum_i m_i\\,g\\,x_{G,i}' },
  ] }];
}
function jansen(c) {
  return [{ h: 'Eight-bar walking leg', ref: 'Norton §2.13, §3.6', blocks: [
    { p: 'Jansen’s leg has eight bodies (with the ground) and ten pins: M = 3·7 − 2·10 = 1, so one crank drives it. The crank, the upper links and the triangles form three closed loops that are solved in sequence for each crank angle.' },
    { p: 'The foot path has a long, nearly flat lower part (ground contact) and a lifted return. Two numbers describe it: the stride length and the duty factor β, the fraction of the cycle spent on the ground:' },
    { eq: '\\beta = \\frac{t_{\\text{stance}}}{T}, \\qquad v_{\\text{walk}} \\approx \\frac{\\text{stride}}{\\beta\\,T}', n: 'β' },
    { p: 'With β above 0.5, legs in phase-shifted groups always leave at least one foot on the ground, so the body moves smoothly without lifting.' },
  ] }];
}
function pendulum(c) {
  return [{ h: 'Equations of motion', ref: 'Norton ch. 10–11', blocks: [
    { p: 'With no drive, the motion follows from the applied forces alone (forward dynamics). The accelerations and the constraint forces are solved together at each instant:' },
    { eq: '\\begin{bmatrix} M & \\Phi_q^{\\mathsf T} \\\\ \\Phi_q & 0 \\end{bmatrix} \\begin{bmatrix} \\ddot q \\\\ \\lambda \\end{bmatrix} = \\begin{bmatrix} Q \\\\ \\gamma - 2\\alpha\\dot\\Phi - \\beta^2\\Phi \\end{bmatrix}', n: 'DAE' },
    { p: 'The extra terms (Baumgarte stabilisation) pull small numerical drift back onto the constraints. Time is advanced with a fourth-order Runge–Kutta scheme. With no friction, the total energy must stay constant, which checks the integration:' },
    { eq: 'E = \\tfrac12\\,\\dot q^{\\mathsf T} M\\,\\dot q + \\sum_i m_i\\,g\\,y_{G,i} = \\text{const}', n: 'E' },
    { p: 'A double pendulum is chaotic: two start poses that differ by a fraction of a degree diverge after a few swings, even though each run conserves energy.' },
  ] }];
}

export function theoryFor(topic, c, kind) {
  let body = [];
  switch (topic) {
    case 'fourbar': body = fourbar(c); break;
    case 'parallelogram': body = parallelogram(c); break;
    case 'straightline': body = straightline(c, kind); break;
    case 'slidercrank': body = slidercrank(c); break;
    case 'oscyl': body = [...oscyl(c), ...slidercrank(c).slice(2)]; break;
    case 'quickreturn': body = quickreturn(c, kind); break;
    case 'scotch': body = scotch(c); break;
    case 'peaucellier': body = peaucellier(c); break;
    case 'sixbar': body = sixbar(c, kind); break;
    case 'fivebar': body = fivebar(c); break;
    case 'toggle': body = [...toggle(c), ...(c.fb ? fourbar(c).slice(2, 3) : [])]; break;
    case 'planetary': body = planetary(c); break;
    case 'gears': body = [gearsBlocks(c)]; break;
    case 'gripper': body = gripper(c); break;
    case 'hydraulic': body = hydraulic(c); break;
    case 'jansen': body = jansen(c); break;
    case 'pendulum': body = pendulum(c); break;
    default: body = [];
  }
  return [mobility(c), ...body.map((s) => ({ ...s, blocks: s.blocks.filter(Boolean) })), solverMethod()];
}
export { deg };
