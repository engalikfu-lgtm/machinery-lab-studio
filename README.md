<p align="center">
  <img src="build/icon-512.png" width="112" alt="Machinery Lab Studio icon">
</p>

<h1 align="center">Machinery Lab Studio</h1>

<p align="center">
  <b>Design, animate and analyse planar mechanisms</b> — linkages, slider-cranks, gears, walking legs —<br>
  with the theory, equations, forces and stresses behind every one of them.
</p>

<p align="center">
  <a href="https://github.com/engalikfu-lgtm/machinery-lab-studio/releases/latest"><img alt="Download" src="https://img.shields.io/github/v/release/engalikfu-lgtm/machinery-lab-studio?label=download&color=c8ff00&labelColor=111111"></a>
  <a href="https://github.com/engalikfu-lgtm/machinery-lab-studio/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/engalikfu-lgtm/machinery-lab-studio/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-2563eb?labelColor=111111"></a>
  <img alt="Platforms" src="https://img.shields.io/badge/Windows%20%C2%B7%20macOS%20%C2%B7%20Linux%20%C2%B7%20Web-ffd600?labelColor=111111">
</p>

<p align="center">
  <img src="docs/screenshots/welcome.png" alt="Machinery Lab Studio welcome screen" width="900">
</p>

---

## See it in 40 seconds
[![Machinery Lab Studio — 40-second tool tour](docs/media/tool-tour-poster.jpg)](docs/media/tool-tour-40s.mp4)

Keyboard shortcuts, the 24-mechanism library, transparent video export, CSV and MATLAB export, the gear wizard, link stress, linkage check and the engineering report, all in the Warm Ivory theme. Click the picture to play the video.

## Download

| | |
|---|---|
| **Windows installer** | `Machinery-Lab-Studio-Setup-2.0.2.exe` from [Releases](https://github.com/engalikfu-lgtm/machinery-lab-studio/releases/latest) |
| **Windows, no install** | `Machinery-Lab-Studio-2.0.2-win-x64.zip` — unzip and run `Machinery Lab Studio.exe` (starts instantly) |
| **Windows portable** | `Machinery-Lab-Studio-2.0.2-portable.exe` — a single file; it unpacks itself for a few seconds on each start |
| **macOS / Linux** | `.dmg` / `.AppImage` from [Releases](https://github.com/engalikfu-lgtm/machinery-lab-studio/releases/latest) |
| **Web** | [engalikfu-lgtm.github.io/machinery-lab-studio](https://engalikfu-lgtm.github.io/machinery-lab-studio/) — runs in any modern browser |

### If Windows blocks the download or the app
The Windows builds are not code-signed (a certificate costs money every year), so Windows and browsers treat them as unknown:

- **Browser says the file “isn't commonly downloaded” or “may be dangerous”** — in Edge open *Downloads → ⋯ → Keep → Show more → Keep anyway*; in Chrome open *Downloads* and choose *Keep*.
- **“Windows protected your PC”** — click **More info → Run anyway**.
- **Defender removes the file or reports a threat** — unsigned Electron apps sometimes trigger a false positive. Prefer the `.zip`, check the file against `SHA256SUMS.txt` on the Release page, and restore it from *Windows Security → Protection history* if you trust it.
- **The portable `.exe` seems to do nothing** — it unpacks itself first (a splash screen shows while it does); give it 10–20 seconds, or use the `.zip`.
- **Downloaded from a ZIP and it will not start** — right-click the `.zip` → *Properties* → tick **Unblock** before extracting, and extract the whole folder (do not run the exe from inside the zip).

## What it does

### A project flow from sketch to report
Start a new mechanism and a board lays out the four steps — **Design → Motion → Dynamics → Engineering report** — each showing its status and key numbers. Click a step and it expands into its workspace.

<img src="docs/screenshots/flow.png" alt="Project flow board" width="900">

### Draw it, drive it, watch it move
Links, plates, ground pivots, sliders, motors, hydraulic cylinders, springs, forces and gears on a 2D drawing board. Paths, velocity and acceleration vectors, instant centres and CAD-style dimensions update live. Two looks: **Warm Ivory** (editorial textbook plates) and **Neo-Brutalist** (bold lab bench).

<img src="docs/screenshots/workspace.png" alt="Jansen walking leg in the motion workspace" width="900">

### An engineering report for every mechanism
Theory and governing equations — Kutzbach mobility, Grashof, Freudenstein, transmission angle, slider-crank kinematics and forces, Willis’ planetary equation, contact ratio and more — written out with this model’s numbers substituted, followed by MATLAB-style graphs, extreme-value tables, design checks and conclusions. Print it or save it as PDF.

<img src="docs/screenshots/report.png" alt="Report: theory and equations" width="445"> <img src="docs/screenshots/report-graphs.png" alt="Report: graphs" width="445">

### A spur-gear generator
Module, tooth counts, pressure angle, face width, bore and backlash. Make a pair, a ring gear with a pinion, or mesh a new gear with an existing one, with a live involute preview, pitch/base/tip/root diameters, centre distance, contact ratio and an undercut check. Press **E**.

<img src="docs/screenshots/gears.png" alt="Spur gear generator" width="900">

### Strength and linkage checks
**Link stress** draws axial, shear and bending-moment diagrams at the critical instant and checks yield, the net section at each hole (Peterson Kt), bearing, tear-out, pin shear, Euler/Johnson buckling and Goodman fatigue. **Linkage check** gives mobility, Grashof class, transmission angle, dead centres and time ratio as five plain cards. Motor sizing, flywheel design and synthesis tools are there too.

<img src="docs/screenshots/stress.png" alt="Link stress tool" width="900">

### A library to learn from
24 classic mechanisms grouped by topic — four-bar classes, slider-crank inversions, straight-line linkages, six-bars, toggles, grippers, gears, dynamics — each with a short lesson and things to try.

<img src="docs/screenshots/library.png" alt="Learn library" width="900">

### Transparent motion videos
Export the motion as a **VP9 WebM with an alpha channel** (or a PNG sequence), drawn in the app's current theme (Warm Ivory by default), ready to drop onto slides or into a video editor.

<img src="docs/screenshots/video-export.png" alt="Video export" width="900">

## How it computes

Each body is described by the coordinates of its points; links, pins, sliders, gears and drives become constraint equations $\Phi(q,t)=0$ solved by Newton–Raphson:

$$\Phi_q\,\Delta q = -\Phi(q,t)$$

Velocities and accelerations come from the same Jacobian, and forces from the equations of motion with Lagrange multipliers:

$$M\,\ddot q + \Phi_q^{\mathsf T}\lambda = Q_{\text{ext}}$$

With the motion prescribed, the multipliers give every joint force and the torque or force each actuator must supply (inverse dynamics). Without drives, the same system is integrated in time with RK4 and Baumgarte stabilisation (forward dynamics). The solver is checked against closed-form four-bar and slider-crank results, energy conservation and Newton’s laws on every link: `npm test` runs 35 unit tests and a campaign of 116 mechanisms.

Not modelled: friction, joint clearance, link flexibility and tooth-contact stresses.

## Run from source

Requires [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone https://github.com/engalikfu-lgtm/machinery-lab-studio.git
cd machinery-lab-studio
npm install
npm start          # desktop app (Electron)
npm run serve      # web version on http://localhost:8080
npm test           # solver tests
```

## Build installers

```bash
npm run dist:win     # Windows: NSIS installer + portable .exe  → release/
npm run dist:mac     # macOS .dmg
npm run dist:linux   # Linux .AppImage
```

Pushing a tag such as `v2.0.2` runs [`.github/workflows/release.yml`](.github/workflows/release.yml), which builds all three platforms on GitHub’s runners and attaches them to a Release. Pushing to `main` publishes the web version with GitHub Pages ([`pages.yml`](.github/workflows/pages.yml)) — enable it once under *Settings → Pages → Source: GitHub Actions*.

## Project structure

```
app/                 the application (plain ES modules, no build step)
  index.html         layout and styles for both themes
  app.js             UI: ribbon, tools, panels, workspaces, flow, report view, exports
  engine.js          planar multibody solver: kinematics, inverse and forward dynamics
  draw2d.js          themed 2D renderer (board, thumbnails, figures, video)
  view2d.js          the drawing-board viewport
  library.js         Learn and Library mechanisms
  theory.js          theory and governing equations for the report
  report.js          report assembly (KaTeX equations, graphs, checks)
  apps.js            motor sizing, flywheel, link stress, linkage check, synthesis
  flow.js            project flow board
  video.js           VP9 + alpha WebM writer and PNG-sequence zip
  plot.js            MATLAB-style plots
  theme.js           theme tokens
electron/main.js     desktop shell (app:// scheme, save dialogs, menus)
scripts/             vendoring of KaTeX and fonts, local server, Pages build, exe icon hook
tests/               solver unit tests and the 116-mechanism campaign
.github/workflows/   CI, releases, GitHub Pages
```

## References

- R. L. Norton, *Design of Machinery*, McGraw-Hill — the chapter for each report section is cited beside it.
- R. G. Budynas and J. K. Nisbett, *Shigley’s Mechanical Engineering Design*, McGraw-Hill — stress, fatigue and buckling.
- P. E. Nikravesh, *Computer-Aided Analysis of Mechanical Systems*, Prentice Hall — constraint formulation.

The report text is written for this project; the equations are standard results.

## Acknowledgements

[KaTeX](https://katex.org) (MIT) typesets the equations · [Fontsource](https://fontsource.org) packages Archivo, IBM Plex and Source Serif 4 (SIL Open Font License) · [Electron](https://www.electronjs.org) and [electron-builder](https://www.electron.build) (MIT) make the desktop app · [resedit](https://github.com/jet2jet/resedit-js) (MIT) sets the Windows icon.

## Licence

[MIT](LICENSE) © 2026 V ([@engalikfu-lgtm](https://github.com/engalikfu-lgtm))
