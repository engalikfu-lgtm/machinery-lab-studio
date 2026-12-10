# Changelog

## Unreleased

- **Report → PDF**: the desktop app saves an A4 PDF directly; browsers open the print dialog (Save as PDF). Cleaner print layout: white page, no blank gaps between sections.
- **Report → LaTeX**: a .zip with `report.tex` (every equation as editable LaTeX), the figures as PNG and a README. Compiles with pdfLaTeX or on Overleaf.
- README: shorter, with one feature sheet instead of separate screenshots.
- Tests: LaTeX escaping, zip validity and a real pdfLaTeX compile when available.
- Fix: Ctrl+S now saves the project while typing in a field (the name box, an inspector value), instead of opening the browser's "Save page" dialog; the edit is committed first.
- Fix: with Loop off, Play at the end of the timeline starts again from the beginning instead of doing nothing.
- Fix: function generator accepts numbers like `2.` and a leading `+` (e.g. `x^2.`, `+x`).
- Fix (desktop): launching the app a second time only focuses the open window, without starting a second one.
- Fix (`npm run serve`): the local server no longer serves files from sibling folders whose name starts with `app`.
- Tests: expression parser.

## 2.0.2 (December 2026)

One look across the app, the downloads and the GitHub page: Warm Ivory.

- New ivory logo: the A-mark in copper and slate on paper, with a gold apex pin. Used for the app header, window icon, Windows .ico, macOS and Linux icons, and the portable exe's splash screen.
- Motion video export now follows the current theme (Warm Ivory by default) with serif point labels; the preview frame and tag in the export dialog follow the theme too.
- README: every screenshot recaptured in Warm Ivory, and the 40-second tool tour replaced with the ivory cut.
- Web app workflow turns GitHub Pages on by itself if it is off (fixes "Get Pages site failed").

## 2.0.1 (December 2026)
- New logo: lime and cobalt links on a yellow pivot, in the app header, favicon, window, taskbar and exe icons, and the README.
- Desktop app reads its files with `fs` inside `app.asar` (no `net.fetch(file://)`), with explicit content types.
- Windows: a `.zip` build that starts instantly beside the installer and the portable exe; the portable exe shows a splash screen while it unpacks; maximum compression.
- The smoke test now also checks that in-app downloads (the report) are saved.
- README: what to do when a browser, SmartScreen or Defender blocks the unsigned Windows build.

## 2.0.0 — Studio (December 2026)
- New look: Warm Ivory and Neo-Brutalist themes, drawn by one 2D renderer for the board, thumbnails, report figures and videos.
- Welcome screen and a project flow board: Design → Motion → Dynamics → Engineering report.
- Engineering report with theory and governing equations for all 24 Learn and 9 Library mechanisms, the model's numbers substituted, MATLAB-style graphs, design checks and conclusions; print or save as PDF.
- Spur gear generator: module, teeth, pressure angle, face width; pair, ring + pinion or mesh with an existing gear; live involute preview, contact ratio and undercut check.
- Link stress: axial, shear and moment diagrams at the critical instant; yield, net section with Peterson Kt, bearing, tear-out, pin shear, Euler/Johnson buckling, Goodman fatigue.
- Linkage check reduced to five clear cards: mobility, Grashof class, transmission angle, dead centres, time ratio.
- Transparent motion video export (VP9 WebM with alpha, or PNG sequence).
- Simple browser list; collapsible Browser and Properties panels.
- Desktop app (Windows, macOS, Linux) with offline fonts and equations.

## 1.x — Machinery Lab
- Planar multibody solver (natural coordinates, Newton–Raphson, inverse and forward dynamics), CAD-style ribbon, Learn library, MATLAB code export, CAD dimensions.
