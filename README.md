<p align="center">
  <img src="build/icon-512.png" width="112" alt="Machinery Lab Studio icon">
</p>

<h1 align="center">Machinery Lab Studio</h1>

<p align="center"><b>Design, animate and analyse planar mechanisms</b>, with the theory behind every result.</p>

<p align="center">
  <a href="https://github.com/engalikfu-lgtm/machinery-lab-studio/releases/latest"><img alt="Download" src="https://img.shields.io/github/v/release/engalikfu-lgtm/machinery-lab-studio?label=download&color=B45309&labelColor=29231E"></a>
  <a href="https://github.com/engalikfu-lgtm/machinery-lab-studio/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/engalikfu-lgtm/machinery-lab-studio/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-2F5D86?labelColor=29231E"></a>
  <img alt="Platforms" src="https://img.shields.io/badge/Windows%20%C2%B7%20macOS%20%C2%B7%20Linux%20%C2%B7%20Web-7A6E62?labelColor=29231E">
</p>

<p align="center">
  <a href="https://engalikfu-lgtm.github.io/machinery-lab-studio/"><b>Try it in your browser</b></a> ·
  <a href="https://github.com/engalikfu-lgtm/machinery-lab-studio/releases/latest"><b>Download</b></a> ·
  <a href="docs/media/tool-tour-40s.mp4"><b>Watch the 40-second tour</b></a>
</p>

<p align="center"><img src="docs/screenshots/features.jpg" alt="Machinery Lab Studio features" width="960"></p>

## Features

- **Draw and run** linkages, sliders, gears, motors, cylinders and springs, with live paths and vectors.
- **24 classic mechanisms** to learn from, each with a short lesson.
- **Analysis**: velocity, acceleration, joint forces, motor torque, link stress, fatigue and buckling.
- **Gear generator**: involute spur gears, contact ratio and undercut check.
- **Engineering report**: theory, equations, graphs and design checks. Export it as **PDF**, **LaTeX** (Overleaf-ready) or HTML.
- **Export data**: CSV for Excel, MATLAB plot scripts, and transparent motion videos.

## Download

| | |
|---|---|
| **Windows** | `Setup` installer, `win-x64.zip` (no install), or `portable.exe` |
| **macOS / Linux** | `.dmg` / `.AppImage` |
| **Web** | [engalikfu-lgtm.github.io/machinery-lab-studio](https://engalikfu-lgtm.github.io/machinery-lab-studio/) |

All files are on the [latest release](https://github.com/engalikfu-lgtm/machinery-lab-studio/releases/latest).

**Windows warns about the file?** The app is not code-signed. In the browser choose **Keep**; on "Windows protected your PC" click **More info → Run anyway**. If the portable exe seems slow, give it a few seconds or use the zip.

## How it computes

Links, pins, sliders, gears and drives become constraint equations $\Phi(q,t)=0$, solved by Newton–Raphson. Forces come from the equations of motion with Lagrange multipliers:

$$M\,\ddot q + \Phi_q^{\mathsf T}\lambda = Q_{\text{ext}}$$

`npm test` checks the solver against closed-form results across 116 mechanisms. Friction, joint clearance and link flexibility are not modelled.

## Run from source

```bash
git clone https://github.com/engalikfu-lgtm/machinery-lab-studio.git
cd machinery-lab-studio
npm install
npm start        # desktop app
npm run serve    # web version on http://localhost:8080
npm test
```

Build installers with `npm run dist:win`, `dist:mac` or `dist:linux`. Pushing a `v*` tag builds every platform and attaches them to a release.

## References

R. L. Norton, *Design of Machinery* · Budynas and Nisbett, *Shigley's Mechanical Engineering Design* · P. E. Nikravesh, *Computer-Aided Analysis of Mechanical Systems*.

Built with [KaTeX](https://katex.org), [Electron](https://www.electronjs.org) and [Fontsource](https://fontsource.org) fonts.

## Licence

[MIT](LICENSE) © 2026 V ([@engalikfu-lgtm](https://github.com/engalikfu-lgtm))
