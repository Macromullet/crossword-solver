export const gridProfiles = {
    en: { alphabet: 'abcdefghijklmnopqrstuvwxyz', keys: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'], example: 'A–Z' },
    es: { alphabet: 'abcdefghijklmnopqrstuvwxyzñ', keys: ['qwertyuiop', 'asdfghjklñ', 'zxcvbnm'], example: 'AÑO, AVION' },
    fr: { alphabet: 'abcdefghijklmnopqrstuvwxyz', keys: ['azertyuiop', 'qsdfghjklm', 'wxcvbn'], example: 'ETE, COEUR' },
    de: { alphabet: 'abcdefghijklmnopqrstuvwxyz', keys: ['qwertzuiop', 'asdfghjkl', 'yxcvbnm'], example: 'SCHOEN, STRASSE' }
};

const gridMappings = {
    en: {},
    es: { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' },
    fr: {
        à: 'a', â: 'a', ä: 'a', ç: 'c', é: 'e', è: 'e', ê: 'e', ë: 'e',
        î: 'i', ï: 'i', ô: 'o', ö: 'o', ù: 'u', û: 'u', ü: 'u', ÿ: 'y', œ: 'oe', æ: 'ae'
    },
    de: { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }
};

export function normalizeGridText(text, lang, allowBlanks = false) {
    if (/^[a-z]+$/.test(text)) return text;
    if (/^[a-zA-Z]+$/.test(text)) return text.toLowerCase();
    const spelling = text.normalize('NFC').toLowerCase().replace(/[^a-z]/g, symbol => {
        if (allowBlanks && (symbol === '.' || symbol === ' ')) return '.';
        return gridMappings[lang][symbol] ?? symbol;
    });
    const allowed = lang === 'es'
        ? (allowBlanks ? /^[a-zñ.]+$/ : /^[a-zñ]+$/)
        : (allowBlanks ? /^[a-z.]+$/ : /^[a-z]+$/);
    return allowed.test(spelling) ? spelling : null;
}

export function parseDictionary(text, lang) {
    const words = new Set();
    for (const line of text.split('\n')) {
        const entry = line.trim();
        if (!entry || (entry.length > 15 && /^[\x00-\x7f]+$/.test(entry))) continue;
        const word = normalizeGridText(entry, lang);
        if (word && word.length >= 2 && word.length <= 15) words.add(word);
    }
    return [...words];
}

export class FastCrosswordSolver {
    constructor(words, lang = 'en') {
        this._data = new Map();
        this._alphabetSize = gridProfiles[lang].alphabet.length;
        this._hasEnye = lang === 'es';

        for (const word of words) {
            if (!this._data.has(word.length)) this._data.set(word.length, { words: [] });
            this._data.get(word.length).words.push(word);
        }
        for (const [length, bucket] of this._data) {
            const { words: entries } = bucket;
            const blocks = Math.ceil(entries.length / 32);
            const masks = new Uint32Array(length * this._alphabetSize * blocks);
            for (let index = 0; index < entries.length; index++) {
                const word = entries[index];
                for (let pos = 0; pos < length; pos++) {
                    const symbol = this._symbolIndex(word.charCodeAt(pos));
                    if (symbol < 0) throw new RangeError('Dictionary entry is not in grid spelling');
                    masks[(pos * this._alphabetSize + symbol) * blocks + (index >>> 5)] |= 1 << (index & 31);
                }
            }
            Object.assign(bucket, { blocks, masks });
        }
    }

    _symbolIndex(code) {
        if (code >= 97 && code <= 122) return code - 97;
        return this._hasEnye && code === 241 ? 26 : -1;
    }

    static fromIndex(index, lang) {
        const solver = new FastCrosswordSolver([], lang);
        solver._data = index;
        return solver;
    }

    exportIndex() {
        return this._data;
    }

    get indexBytes() {
        return [...this._data.values()].reduce((total, { masks }) => total + masks.byteLength, 0);
    }

    query(pattern, wildcard = '.') {
        const bucket = this._data.get(pattern.length);
        if (!bucket) return [];
        const { words, blocks, masks } = bucket;
        const offsets = [];
        for (let pos = 0; pos < pattern.length; pos++) {
            if (pattern[pos] === wildcard) continue;
            let code = pattern.charCodeAt(pos);
            if ((code >= 65 && code <= 90) || code === 209) code += 32;
            const symbol = this._symbolIndex(code);
            if (symbol < 0) return [];
            offsets.push((pos * this._alphabetSize + symbol) * blocks);
        }
        if (!offsets.length) return words.slice();

        const matches = [];
        for (let block = 0; block < blocks; block++) {
            let bits = masks[offsets[0] + block];
            for (let i = 1; i < offsets.length && bits !== 0; i++) {
                bits &= masks[offsets[i] + block];
            }
            while (bits !== 0) {
                const bit = bits & -bits;
                matches.push(words[(block << 5) + 31 - Math.clz32(bit)]);
                bits &= bits - 1;
            }
        }
        return matches;
    }
}
