import { FastCrosswordSolver, parseDictionary } from './solver.mjs';

const fallbackDictionaries = {
    en: [
        "apple", "banana", "orange", "grape", "lemon", "cherry", "peach",
        "computer", "keyboard", "mouse", "monitor", "laptop", "tablet", "phone",
        "table", "chair", "sofa", "desk", "bed", "lamp", "clock", "window", "door",
        "water", "coffee", "tea", "juice", "milk", "bread", "butter", "cheese",
        "happy", "smile", "laugh", "enjoy", "friend", "family", "house", "garden",
        "hello", "world", "earth", "space", "star", "moon", "sun", "planet", "ocean",
        "green", "blue", "red", "yellow", "black", "white", "purple", "orange",
        "small", "large", "tiny", "huge", "fast", "slow", "early", "late", "now",
        "plant", "tree", "flower", "grass", "river", "lake", "mountain", "valley"
    ],
    es: [
        "casa", "perro", "gato", "libro", "mesa", "silla", "coche", "agua",
        "comida", "tiempo", "ciudad", "país", "mundo", "vida", "trabajo",
        "escuela", "amigo", "familia", "año", "padre", "madre", "hijo", "hija",
        "hermano", "hermana", "mujer", "hombre", "mano", "pie", "cabeza",
        "amor", "feliz", "triste", "grande", "alto", "bajo", "blanco", "negro",
        "rojo", "azul", "verde", "amarillo", "sol", "luna", "cielo", "tierra",
        "aire", "fuego", "playa", "mar", "rio", "arbol", "flor", "planta"
    ],
    fr: [
        "maison", "chien", "chat", "livre", "table", "chaise", "voiture", "eau",
        "nourriture", "temps", "ville", "pays", "monde", "vie", "travail",
        "école", "ami", "famille", "pere", "mere", "fils", "fille",
        "frere", "soeur", "femme", "homme", "main", "pied", "tête",
        "amour", "heureux", "triste", "grand", "haut", "bas", "blanc", "noir",
        "rouge", "bleu", "vert", "jaune", "soleil", "lune", "ciel", "terre",
        "été", "air", "feu", "plage", "mer", "riviere", "arbre", "fleur", "plante"
    ],
    de: [
        "haus", "hund", "katze", "buch", "tisch", "stuhl", "auto", "wasser",
        "essen", "zeit", "stadt", "land", "welt", "leben", "arbeit",
        "schule", "freund", "familie", "vater", "mutter", "sohn", "tochter",
        "bruder", "schwester", "frau", "mann", "hand", "fuss", "kopf",
        "liebe", "glück", "traurig", "gross", "hoch", "niedrig", "weiss", "schwarz",
        "rot", "blau", "grün", "gelb", "sonne", "mond", "himmel", "erde",
        "schön", "straße", "tür", "luft", "feuer", "strand", "meer", "fluss", "baum", "blume", "pflanze"
    ]
};

// Full word lists: Letterpress Word List (https://github.com/lorenbrichter/Words), CC0-1.0.
const cacheName = `crossword-dictionaries-v1:${new URL('.', import.meta.url)}`;
const fullSolvers = new Map();

async function openDictionaryCache() {
    try {
        return await globalThis.caches?.open(cacheName);
    } catch {
        return undefined;
    }
}

function buildInWorker(text, lang, signal) {
    return new Promise((resolve, reject) => {
        signal.throwIfAborted();
        const worker = new Worker(new URL('./js/index-worker.js', import.meta.url), { type: 'module' });
        const finish = (callback, value) => {
            worker.terminate();
            signal.removeEventListener('abort', abort);
            callback(value);
        };
        const abort = () => finish(reject, signal.reason);
        signal.addEventListener('abort', abort, { once: true });
        worker.addEventListener('message', ({ data }) => {
            if (data.error) finish(reject, new Error(data.error));
            else finish(resolve, data.empty ? null : FastCrosswordSolver.fromIndex(data.index, lang));
        }, { once: true });
        worker.addEventListener('error', event => {
            event.preventDefault();
            finish(reject, new Error(event.message || 'Index worker failed'));
        }, { once: true });
        try {
            worker.postMessage({ text, lang });
        } catch (error) {
            finish(reject, error);
        }
    });
}

async function buildSolver(text, lang, signal) {
    try {
        return await buildInWorker(text, lang, signal);
    } catch {
        signal.throwIfAborted();
        const words = parseDictionary(text, lang);
        return words.length ? new FastCrosswordSolver(words, lang) : null;
    }
}

export async function loadFullDictionary(lang, signal) {
    if (fullSolvers.has(lang)) {
        const solver = fullSolvers.get(lang);
        fullSolvers.delete(lang);
        fullSolvers.set(lang, solver);
        return solver;
    }

    const url = new URL(`./dictionaries/${lang}.txt`, import.meta.url);
    const cache = await openDictionaryCache();
    signal.throwIfAborted();

    let cached;
    try {
        cached = await cache?.match(url);
    } catch {
        // Storage can be disabled or full; online lookup still works.
    }
    const response = cached ?? await fetch(url, { signal });
    if (!response.ok) throw new Error(`Dictionary response: ${response.status}`);

    const text = await response.text();
    signal.throwIfAborted();
    const solver = await buildSolver(text, lang, signal);
    if (!solver) {
        if (cached) await cache.delete(url);
        throw new Error('Empty dictionary');
    }
    if (!cached && cache) {
        try {
            // Cache from the page so even the first load is available offline.
            await cache.put(url, new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
        } catch {
            // A cache write failure must not discard a working dictionary.
        }
    }
    signal.throwIfAborted();
    fullSolvers.set(lang, solver);
    if (fullSolvers.size > 2) fullSolvers.delete(fullSolvers.keys().next().value);
    return solver;
}

export function loadFallbackDictionary(lang) {
    return new FastCrosswordSolver(parseDictionary(fallbackDictionaries[lang].join('\n'), lang), lang);
}
