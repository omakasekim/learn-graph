# Changelog

## 1.2.1 - 2027-01-02

### Fixed
- On a phone the curriculum graph was squeezed into a strip beside the topic panel. The panel now stands below the graph, and the graph keeps a readable size and scrolls.
- Dragging moved the graph more slowly than the pointer on canvases smaller than the drawing, and zooming ran away from the middle of the canvas.
- Topics could not be reached with the keyboard.
- Progress marked in one tab was overwritten by another open tab.
- The command palette could not run a command with the keyboard. Arrow keys and Enter now work. Shortcuts no longer change the page behind an open dialog, and they keep working after a slider or checkbox was used.
- A share link opened in a tab that already shows the page did nothing, and the pasted stack was missing from the link.
- Play did nothing once a replay had ended. Heapify always named node 2 as its start, whatever the length of the list.
- Skill gap: `k8s` and `kubernetes` counted as two skills; MySQL, MariaDB and Docker Compose were not recognised; any Google Go module counted as gRPC. A requirement such as `git+https://…` counted as knowing git.
- The OSSU track was called "accredited-equivalent". OSSU is not accredited.
- Extension: uploaded pictures and other pages of GitHub were counted as repositories, the switch reached only the tab in front, and the version number had stayed at 1.1.0.

### Changed
- PNG exports have twice the resolution.

## 1.2.0 - 2026-12-24

### Added
- The command line tool now does what it said: `scan` reads a project's manifests and reports covered topics and what to learn next, `text` does the same for a list of skills. Before, it only printed the git branch and a link.

### Fixed
- Skill gap: a stack in which nothing was recognised scored 12% on every axis, and full coverage was shown as 98%. Usual spellings such as PostgreSQL, Node.js, Next.js and C++, and package names such as `pg`, were not recognised. Topics already marked as mastered were still recommended.
- New visitors started with five topics already marked as mastered or in progress. Progress now starts empty; saved progress is kept.
- The SVG export was not valid XML (unescaped `&`), so it did not open, and the PNG export silently produced nothing. Labels of the radar chart were cut off.
- QuickSort trace: a step announced a swap when the element was already in place, and the worst-case stack is O(n), not O(log n). A binary search that finds nothing now ends with a step that says so.
- Extension: the badge counted links instead of repositories, appeared on every GitHub page, and did not follow GitHub's in-page navigation. It now asks only for the `storage` permission.
- Ctrl+R and Cmd+1 triggered the app's own shortcuts; Share and PNG export reported success even when they failed; Space on a focused button also started the replay.

## 1.1.0 - 2026-12-22

### Fixed
- Mastery progress read from `localStorage` was trusted as-is. A stored `null` or array blanked the page on load, and a non-string status crashed the SVG export. Stored progress is now validated: unknown nodes and statuses are dropped, and anything that is not an object falls back to the default progress.

### Changed
- Toolchain: Vite 5 -> 8, Vitest 2 -> 5, @vitejs/plugin-react 4 -> 6. `npm audit`: 6 findings (3 critical) -> 0. JS bundle 209.4 -> 202.1 kB, CSS 18.1 -> 16.5 kB. Node.js 22.12+ is now required (CI uses Node 24).

## 1.0.0

- Curriculum DAG, skill-gap scanner, algorithm and Big-O lab, `#state=` share links (validated since the 2026-12-20 fix), Chrome MV3 overlay and CLI companion.
