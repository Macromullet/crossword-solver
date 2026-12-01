import { FastCrosswordSolver, parseDictionary } from '../solver.mjs';

self.addEventListener('message', ({ data: { text, lang } }) => {
    try {
        const words = parseDictionary(text, lang);
        if (!words.length) {
            self.postMessage({ empty: true });
            return;
        }
        const index = new FastCrosswordSolver(words, lang).exportIndex();
        self.postMessage({ index }, Array.from(index.values(), ({ masks }) => masks.buffer));
    } catch (error) {
        self.postMessage({ error: error.message });
    }
});
