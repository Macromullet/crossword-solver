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

The [solver](solver.mjs) groups normalized words by length and intersects positional bitsets backed by a flat `Uint32Array`. A constrained query over a bucket takes O(L + B × K + M): L is pattern length, B is the number of 32-word blocks, K is the number of known letters, and M is the number of matches. The UI shows the total and renders at most 200 results.

```sh
npm ci
npm test
npx playwright install chromium firefox webkit
npm run test:browser
node benchmark.js en
node benchmark.js de
```

The benchmark runs the production solver against a linear reference and separates dictionary reading, normalization, index building, and querying. In the browser, a worker builds full dictionary indexes so the interface stays responsive while loading. See [the algorithm explanation](ALGORITHM_EXPLAINED.md) for a walkthrough.

## License

[MIT](LICENSE.md)
