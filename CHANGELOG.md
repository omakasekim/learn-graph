# Changelog

## 1.1.0 - 2026-12-22

### Fixed
- Mastery progress read from `localStorage` was trusted as-is. A stored `null` or array blanked the page on load, and a non-string status crashed the SVG export. Stored progress is now validated: unknown nodes and statuses are dropped, and anything that is not an object falls back to the default progress.

### Changed
- Toolchain: Vite 5 -> 8, Vitest 2 -> 5, @vitejs/plugin-react 4 -> 6. `npm audit`: 6 findings (3 critical) -> 0. JS bundle 209.4 -> 202.1 kB, CSS 18.1 -> 16.5 kB. Node.js 22.12+ is now required (CI uses Node 24).

## 1.0.0

- Curriculum DAG, skill-gap scanner, algorithm and Big-O lab, `#state=` share links (validated since the 2026-12-20 fix), Chrome MV3 overlay and CLI companion.
