import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FastCrosswordSolver, gridProfiles, parseDictionary } from './solver.mjs';

const lang = process.argv[2] ?? 'en';
if (!Object.hasOwn(gridProfiles, lang)) {
    throw new Error('Usage: node benchmark.js [en|es|fr|de]');
}

let start = performance.now();
const data = readFileSync(new URL(`./dictionaries/${lang}.txt`, import.meta.url), 'utf8');
const readMs = performance.now() - start;
start = performance.now();
const words = parseDictionary(data, lang);
const parseMs = performance.now() - start;
start = performance.now();
const solver = new FastCrosswordSolver(words, lang);
const buildMs = performance.now() - start;
console.log(`${lang}: ${words.length.toLocaleString()} grid entries, ${(solver.indexBytes / 1024 ** 2).toFixed(2)} MiB in masks`);
console.log(`Read: ${readMs.toFixed(1)} ms; normalize: ${parseMs.toFixed(1)} ms; index: ${buildMs.toFixed(1)} ms`);

for (const pattern of ['ab', 'a....', '..a..', '..ing', 'p.zz..', '.......z..', '.....', '.ñ.']) {
    const linear = () => words.filter(word => word.length === pattern.length &&
        Array.from(pattern).every((symbol, i) => symbol === '.' || symbol === word[i]));
    const expected = linear();
    assert.deepEqual(solver.query(pattern), expected, pattern);
    start = performance.now();
    for (let i = 0; i < 100; i++) solver.query(pattern);
    const queryMs = (performance.now() - start) / 100;
    start = performance.now();
    for (let i = 0; i < 5; i++) linear();
    const linearMs = (performance.now() - start) / 5;
    console.log(`${pattern.padEnd(12)} ${String(expected.length).padStart(6)} matches | index ${queryMs.toFixed(3)} ms | linear ${linearMs.toFixed(3)} ms`);
}
