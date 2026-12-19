# Design — three concepts, selection, Design DNA

Round-2 research grounding: [`RESEARCH-NEXT-PHASE.md`](RESEARCH-NEXT-PHASE.md)
(award-interface patterns, material systems, rendering technique decisions,
feature realism). This document records decisions; whether the rendered
result achieves them is judged only from screenshots/live inspection — see
`QUALITY-LEDGER.md`, where visual checks remain NOT VERIFIED pending
re-inspection after Round-2 fixes.

## Concept A — Spatial Precision (selected)
Architectural clarity + optical depth: porcelain/graphite surfaces, titanium/graphite structure, per-studio material accents, sculptural SVG icons, a Creative Command Dock like a precision instrument rail, CSS-3D layered hero (assets → Publishing Passport). Scores: originality 4/5, usability 5/5, distinction 4/5, feasibility 5/5, performance 5/5.

## Concept B — Editorial Atelier
Magazine-like typographic spreads, oversized serif headlines, tools as articles. Beautiful for Caption/Document, weak for dense tool grids and dock navigation; slower to scan. Originality 4, usability 3, distinction 4, feasibility 4, performance 5. Rejected: discovery suffers.

## Concept C — Orbital Console
Dark sci-fi radial hub, glowing orbits, WebGL centrepiece. Memorable but generic-futuristic, heavy on slow connections, accessibility risk, and contradicts the calm professional instrument brief. Originality 2, usability 2, distinction 3, feasibility 2, performance 2. Rejected. A lazy, opt-in WebGL hero may be revisited only with measured evidence (Roadmap Phase F); scroll-driven camera narratives are rejected outright (no scroll hijacking; tools are task-first).

## Design DNA (Spatial Precision)
- **Materials:** porcelain, titanium, brushed aluminium, optical glass, graphite, translucent polymer, satin ceramic, controlled spectral accents. Optical-glass surfaces only over controlled grounds with a solid barrier layer behind text; neumorphism rejected for interactive elements (contrast failures).
- **Colour:** porcelain-white light theme, graphite/obsidian dark; each studio owns a material colour family — never one gradient recoloured six times (Round-2 identities below).
- **Geometry:** faceted refinement mark (logo: three facets converging to a completion point); distinct studio silhouettes (cinematic frame, optical layers, waveform bars, typography block, folded paper, archive trays).
- **Typography:** system sans stack (fast, international), letterspaced wordmark, tabular data in tables. Research note: typography does more work than WebGL — invest in type scale/tracking before any engine.
- **Motion:** purposeful hover lift on dock/cards, hero layer parallax on hover only, reduced-motion + static fallback, no scroll hijacking or ambient loops. View Transitions and scroll-reveal are progressive enhancements only, `@supports`-guarded, never gating legibility.
- **Signature interaction:** Creative Command Dock (keyboard arrows, active studio state) + Ctrl/Cmd+K command center; Publishing Passport seal card. The hero has one job — six studios converging into the Publishing Passport — with the headline as plain HTML that paints before any decoration.

## Per-studio material identities (Round 2)

| Studio | Material | Colour family | Geometry language |
|---|---|---|---|
| Video Lab | Obsidian optical glass, spectral edge | Deep indigo → cyan spectral | Cinematic frame, aperture blades |
| Image Studio | Satin ceramic + pigment | Warm coral/amber pigment | Overlapping optical layers |
| Audio Lab | Brushed titanium, anodized | Teal-green anodized metal | Dimensional waveform bars |
| Caption Studio | Porcelain paper, ink | Ink navy on porcelain, signal yellow accent | Architectural type blocks |
| Document Lab | Folded paper, graphite | Graphite + cool slate, stamp red accent | Precision folds, stacked sheets |
| Delivery Studio | Engineered polymer, safety markings | Deep violet + amber seal | Archive crate, seal/stamp |

## Live-QA defects feeding Round 2 (v1.0.0, real browser)

Fixed dock overlapping content/footer; large blank area on tool/Passport
pages; Passport page missing a visible heading (Round-2 Passport rendering
adds H1 + introduction + limitations section to balance the page); tool-load
flash; hero missing Document/Delivery studios with a CAPTIONS overlap;
workflow date wrapping; theme glyph clipped. Fixes are in progress this
round and **pending re-inspection** — see `VERIFICATION.md`.

## Facet light direction (Round 9, design pass 8)

Materials differ by **light direction**, not only hue/geometry: each studio
(plus Passport) has a distinct `--facet` angle driving a white sheen capped
at 12% over dock/studio icons and primary buttons. The cap is numeric, not
taste: a 20% sheen script-measured 3.88:1 for white text on the video
material (AA failure) and was rejected; at 12% the worst touched text pair
is 4.57:1 across 90 script-checked pairs. Sheen/shadows drop entirely under
forced-colours and print; hover depth is shadow-only and gated behind
`prefers-reduced-motion: no-preference`. Rendered result pending Phase A
re-inspection.

## Spectral spine + glass depth (Round 13, design pass 12)

Each studio gains a **second hue**, not a same-tone shade: `--spine` mixes
the studio's `--me` into its `--ma` (35% light / 75% dark) and
renders as a 3px logical inline-start spine on cards (RTL-mirroring), a
symmetric edge-light gradient on the dock's active bar, spectral text
selection, and accent-tinted command-dialog glass. Input wells carve
deeper with a lit lower lip; badges gain a contact edge in their state
colour. No new colours; 115 token-parsed contrast pairs, worst text
5.06:1, worst UI 3.16:1 (an initial 45%/65% mix failed at 2.80:1 and was
retuned, not excused). Forced-colours/print/reduced-motion/320px guards
cover every addition; CSS gzip 13,120 B under the 13,200 guard. Rendered
result pending Phase A re-inspection.

## Self-critique (honest)
Still to inspect with real renders after fixes: hero layer text contrast,
dock crowding at 320px, table density on mobile, dark-theme accent contrast,
card repetition across studios, Passport page balance. These are UNVERIFIED
until screenshot review (see QUALITY-LEDGER). No visual-excellence claim is
made on the basis of code or intent alone.
