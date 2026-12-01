import assert from 'node:assert/strict';
import test from 'node:test';
import { FastCrosswordSolver, normalizeGridText, parseDictionary } from '../solver.mjs';

test('typed-array matching agrees with a linear oracle at word-block boundaries', () => {
    for (const count of [31, 32, 33, 65]) {
        const words = Array.from({ length: count }, (_, i) =>
            'a' + String.fromCharCode(97 + Math.floor(i / 26), 97 + i % 26));
        const solver = new FastCrosswordSolver(words);
        for (const pattern of ['...', 'a..', '.b.', '..f', 'ABF', 'zz.', 'a.']) {
            const expected = words.filter(word => word.length === pattern.length &&
                Array.from(pattern.toLowerCase()).every((c, i) => c === '.' || word[i] === c));
            assert.deepEqual(solver.query(pattern), expected, `${count}: ${pattern}`);
        }
    }
});

test('non-grid query symbols cannot alias another mask or yield phantom matches', () => {
    const solver = new FastCrosswordSolver(['cat', 'dog']);
    for (const pattern of ['..é', '.`.', '..1', '.Ñ.', '..~', 'İ..']) {
        assert.deepEqual(solver.query(pattern), [], pattern);
    }
    assert.deepEqual(solver.query('c?t', '?'), ['cat']);
});

test('grid spellings normalize, deduplicate and use length after expansion', () => {
    const es = parseDictionary('año\nan\u0303o\nano\nAVIÓN\navion\nU\u0308VA', 'es');
    assert.deepEqual(es, ['año', 'ano', 'avion', 'uva']);
    const solver = new FastCrosswordSolver(es, 'es');
    assert.deepEqual(solver.query('.Ñ.'), ['año']);
    assert.deepEqual(solver.query('.N.'), ['ano']);
    assert.deepEqual(parseDictionary('été\ne\u0301te\u0301\ncœur\nÇÀ\nl’été', 'fr'), ['ete', 'coeur', 'ca']);
    assert.deepEqual(parseDictionary('schön\nschoen\nSTRAẞE\nÖ\n' + 'a'.repeat(14) + 'ü', 'de'),
        ['schoen', 'strasse', 'oe']);
    assert.equal(normalizeGridText('É. ß', 'fr', true), null);
    assert.equal(normalizeGridText('É. Ç', 'fr', true), 'e..c');
});
