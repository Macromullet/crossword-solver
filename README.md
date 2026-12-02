# Crossword Solver

A static, browser-based word finder for crossword grids. Choose a language and word length (2–15), then enter the letters you know. Leave unknown cells blank or use a period. Select a match to fill the pattern. Long patterns wrap in reading order on narrow screens, and the optional on-screen keyboard stays below the grid.

The Newspaper theme is the default. Modern, Google, Apple, Microsoft, and Silly remain available from the theme picker.

## Run locally

Use Node.js 24 or newer:

```sh
npm run serve
```

Open `http://127.0.0.1:8765/` (or `http://127.0.0.1:8765/crossword-solver/` to emulate a GitHub Pages project path). Serve over HTTP locally rather than opening `index.html` as a file: modules, dictionary fetches, and service workers need a web origin. The deployed site needs no Node.js or build step.

## Grid spelling

A grid spelling describes what goes in the cells; individual publishers can use different rules.

| Dictionary | Grid spelling |
| --- | --- |
| English | A–Z |
| Spanish | Vowel marks are folded; Ñ stays distinct from N. `AVIÓN → AVION`, `AÑO → AÑO`. |
| French | Accents and Ç are folded; Œ and Æ expand. `ÉTÉ → ETE`, `CŒUR → COEUR`. |
| German | Ä, Ö, Ü, and ß expand to AE, OE, UE, and SS. `SCHÖN → SCHOEN`. |

Length is counted after conversion. Pasting can fill successive cells, including letters that expand; a paste that does not fit leaves the pattern unchanged. The full word lists are attributed to the [Letterpress Word List](https://github.com/lorenbrichter/Words) (CC0-1.0).

## Installation and offline use

Install the PWA through a supporting browser. The app shell is precached on installation, and each full dictionary is cached after its first successful load. A language you have never loaded uses a small built-in dictionary if selected while offline; the app marks it as limited and lets you retry when online. Browser storage settings and eviction can affect availability.

When shipping changes to precached assets, update the shell version in `service-worker.js` so clients install the new shell as a unit.

## Solver and validation

The solver indexes which words have each letter in each cell. To search `a.p.e`, it selects the five-letter bucket and intersects the sets for `a` in cell 1, `p` in cell 3, and `e` in cell 5. Unknown cells impose no restriction; both `apple` and `ample` fit.

Those sets are stored as bitsets, so each AND operation filters up to 32 words at once. The index trades upfront work and memory for faster repeated searches. This finds words that fit a pattern; it does not interpret clues or solve an entire grid. The UI shows the total and renders at most 200 results, in dictionary order.

Each integer AND is O(1), but a full query is not: it visits the selected bucket's 32-word blocks and recovers the matches. For fixed-length patterns, worst-case lookup is O(N) in the bucket size. The speedup comes from packed operations and reusable comparisons, not a constant-time search.

Start with [the worked algorithm explanation](ALGORITHM_EXPLAINED.md), or see [the visual walkthrough](algorithm_diagram.md). The explanation also compares regex, tries, and scans, discusses memory/performance tradeoffs, and distinguishes input normalization from the [solver API](solver.mjs).

### Validation commands

After installing dependencies, run the solver tests. Browser tests also require Playwright's browsers:

```sh
npm ci
npm test
npx playwright install chromium firefox webkit
npm run test:browser
node benchmark.js en
node benchmark.js de
```

The benchmark runs selected production-solver queries against a linear reference and separates dictionary reading, normalization, index building, and querying. In the browser, a worker normally prepares full dictionary indexes so the interface stays responsive while loading; queries run on the main thread.

## License

[MIT](LICENSE.md)
